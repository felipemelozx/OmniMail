import { IEmail, IEmailBody, EmailActionType } from '../common/types';
import { parseMimeMessage } from '../common/mimeParser';
import { getCookieHeader } from './gmailService';

/**
 * Gmail session-based (cookie) access to message bodies and mailbox actions.
 * NOTE: relies on Gmail's undocumented web endpoints (ik / at / act / view=om),
 * same approach used by Checker Plus. May break if Gmail changes them.
 */

interface IGmailSession {
  ik: string;
  at: string;
  fetchedAt: number;
}

interface IRequestResult {
  ok: boolean;
  status: number;
  text: string;
}

const SESSION_TTL_MS = 10 * 60 * 1000;
const sessionCache = new Map<number, IGmailSession>();
const inflightSessions = new Map<string, Promise<IGmailSession>>();
const SESSION_STORAGE_KEY = 'gmail_checker_sessions';

/** chrome.storage.session survives service-worker suspension (not available everywhere → memory fallback). */
async function loadPersistedSession(accountIndex: number): Promise<IGmailSession | null> {
  try {
    if (!chrome.storage?.session) return null;
    const res = await chrome.storage.session.get(SESSION_STORAGE_KEY);
    const all = (res[SESSION_STORAGE_KEY] as Record<string, IGmailSession>) || {};
    return all[accountIndex] || null;
  } catch {
    return null;
  }
}

async function persistSession(accountIndex: number, session: IGmailSession): Promise<void> {
  try {
    if (!chrome.storage?.session) return;
    const res = await chrome.storage.session.get(SESSION_STORAGE_KEY);
    const all = (res[SESSION_STORAGE_KEY] as Record<string, IGmailSession>) || {};
    all[accountIndex] = session;
    await chrome.storage.session.set({ [SESSION_STORAGE_KEY]: all });
  } catch {
    // ignore: memory cache still works
  }
}

/** A response that is a Google sign-in page rather than a real Gmail answer. */
function looksLikeLoginPage(text: string): boolean {
  return /accounts\.google\.com\/(?:ServiceLogin|v3\/signin)/i.test(text.slice(0, 5000));
}

/** Strict validity for action POSTs: 2xx, not 405, and not a sign-in page. */
const isActionOk = (r: IRequestResult) => r.ok && r.status !== 405 && !looksLikeLoginPage(r.text);

const ACTION_CODES: Record<EmailActionType, string> = {
  read: 'rd',
  unread: 'ur',
  archive: 'rc_^i',
  trash: 'tr',
  spam: 'sp',
};

// ---------- IDs ----------

/** Returns { hex, dec } message ids extracted from the Atom feed entry. */
export function getMessageIds(email: IEmail): { hex: string; dec: string } | null {
  let dec = '';
  const idMatch = /(\d{10,})\s*$/.exec(email.id || '');
  if (idMatch) dec = idMatch[1];

  let hex = '';
  const linkMatch = /[?&]message_id=([0-9a-f]+)/i.exec(email.link || '');
  if (linkMatch) hex = linkMatch[1].toLowerCase();

  try {
    if (!hex && dec) hex = BigInt(dec).toString(16);
    if (!dec && hex) dec = BigInt(`0x${hex}`).toString(10);
  } catch {
    // ignore
  }

  return hex && dec ? { hex, dec } : null;
}

// ---------- Transport ----------

async function directRequest(url: string, init: RequestInit): Promise<IRequestResult | null> {
  try {
    const cookieHeader = await getCookieHeader();
    const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
    if (cookieHeader) headers['Cookie'] = cookieHeader;

    const res = await fetch(url, { ...init, headers, credentials: 'include' });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } catch (err) {
    console.debug('Direct Gmail request failed:', err);
    return null;
  }
}

/** Runs the request inside an open Gmail tab (same-origin) — fallback for Firefox/Zen cookie isolation. */
async function tabRequest(url: string, init: RequestInit): Promise<IRequestResult | null> {
  try {
    if (!chrome.tabs || !chrome.scripting) return null;
    const tabs = await chrome.tabs.query({ url: '*://mail.google.com/*' });
    for (const tab of tabs) {
      if (!tab.id) continue;
      try {
        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: async (u: string, method: string, body: string | null, headers: Record<string, string>) => {
            try {
              const res = await fetch(u, { method, body, headers, credentials: 'include' });
              return { ok: res.ok, status: res.status, text: await res.text() };
            } catch {
              return null;
            }
          },
          args: [
            url,
            init.method || 'GET',
            (init.body as string) ?? null,
            (init.headers as Record<string, string>) || {},
          ],
        });
        const result = results?.[0]?.result as IRequestResult | null | undefined;
        if (result) return result;
      } catch {
        // Tab may be discarded or restricted
      }
    }
  } catch (err) {
    console.debug('Tab Gmail request failed:', err);
  }
  return null;
}

async function gmailRequest(
  url: string,
  init: RequestInit,
  isValid: (r: IRequestResult) => boolean
): Promise<IRequestResult> {
  const direct = await directRequest(url, init);
  if (direct && isValid(direct)) return direct;

  const viaTab = await tabRequest(url, init);
  if (viaTab && isValid(viaTab)) return viaTab;

  return direct || viaTab || { ok: false, status: 0, text: '' };
}

// ---------- Session tokens ----------

function extractIk(html: string): string {
  const patterns = [
    /GM_ID_KEY\s*=\s*['"]([0-9a-f]+)['"]/i,
    /var GLOBALS=\[(?:[^,\]]*,){9}"([0-9a-f]{6,})"/i,
    /["']ik["']\s*[:,]\s*["']([0-9a-f]{6,})["']/i,
  ];
  for (const p of patterns) {
    const m = p.exec(html);
    if (m) return m[1];
  }
  return '';
}

function extractAtFromHtml(html: string): string {
  const patterns = [
    /GM_ACTION_TOKEN\s*=\s*['"]([^'"]+)['"]/i,
    /["']at["']\s*[:,]\s*["']([A-Za-z0-9_-]{10,})["']/i,
    /\["at",\s*"([A-Za-z0-9_-]{10,})"/i,
    /['"]at['"]\s*,\s*['"]([A-Za-z0-9_-]{10,})['"]/i,
    /[?&]at=([A-Za-z0-9_-]{10,})/,
  ];
  for (const p of patterns) {
    const m = p.exec(html);
    if (m) return m[1];
  }
  return '';
}

async function getAtFromGmailTab(accountIndex: number): Promise<string> {
  try {
    if (!chrome.tabs || !chrome.scripting) return '';
    const allTabs = await chrome.tabs.query({ url: '*://mail.google.com/*' });
    // Prefer tabs of the requested account; fall back to the rest only if none match
    const scoped = allTabs.filter((t) => (t.url || '').includes(`/mail/u/${accountIndex}/`));
    const tabs = scoped.length > 0 ? scoped : accountIndex === 0 ? allTabs : [];
    for (const tab of tabs) {
      if (!tab.id) continue;
      try {
        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            try {
              const w = window as any;
              if (w.GM_ACTION_TOKEN) return w.GM_ACTION_TOKEN;
              const match = document.cookie.match(/GMAIL_AT=([^;]+)/);
              if (match) return match[1];
              if (Array.isArray(w.GLOBALS)) {
                for (const item of w.GLOBALS) {
                  if (typeof item === 'string' && item.length > 15) {
                    return item;
                  }
                }
              }
            } catch {
              // ignore
            }
            return '';
          },
        });
        const token = results?.[0]?.result;
        if (token && typeof token === 'string' && token.length > 5) return token;
      } catch {
        // ignore
      }
    }
  } catch (err) {
    console.debug('Failed to get AT from tab:', err);
  }
  return '';
}

async function getAtCookie(accountIndex: number): Promise<string> {
  try {
    if (!chrome.cookies) return '';
    const cookie = await chrome.cookies.get({
      url: `https://mail.google.com/mail/u/${accountIndex}/`,
      name: 'GMAIL_AT',
    });
    return cookie?.value || '';
  } catch {
    return '';
  }
}

export async function getGmailSession(accountIndex: number, forceRefresh = false): Promise<IGmailSession> {
  if (!forceRefresh) {
    let cached = sessionCache.get(accountIndex);
    if (!cached) {
      const persisted = await loadPersistedSession(accountIndex);
      if (persisted) {
        cached = persisted;
        sessionCache.set(accountIndex, persisted);
      }
    }
    if (cached && Date.now() - cached.fetchedAt < SESSION_TTL_MS) return cached;
  }

  // Deduplicate concurrent loads (e.g. body fetch + mark-as-read in parallel)
  const key = `${accountIndex}:${forceRefresh}`;
  const pending = inflightSessions.get(key);
  if (pending) return pending;
  const promise = loadGmailSession(accountIndex).finally(() => inflightSessions.delete(key));
  inflightSessions.set(key, promise);
  return promise;
}

async function loadGmailSession(accountIndex: number): Promise<IGmailSession> {
  const res = await gmailRequest(
    `https://mail.google.com/mail/u/${accountIndex}/`,
    { method: 'GET' },
    (r) => r.ok && !!extractIk(r.text)
  );

  const ik = extractIk(res.text);
  if (!ik) {
    throw new Error('Não foi possível obter a sessão do Gmail (token ik). Abra o Gmail no navegador e tente novamente.');
  }

  let at = (await getAtCookie(accountIndex)) || extractAtFromHtml(res.text);
  if (!at) {
    at = await getAtFromGmailTab(accountIndex);
  }

  const session: IGmailSession = { ik, at, fetchedAt: Date.now() };
  sessionCache.set(accountIndex, session);
  await persistSession(accountIndex, session);
  return session;
}

// ---------- Body ----------

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&amp;/g, '&');
}

function looksLikeMime(text: string): boolean {
  return /^(?:[\w-]+:.*\r?\n)+/m.test(text.slice(0, 2000)) && /\n(?:from|subject|content-type):/i.test(`\n${text.slice(0, 20000)}`);
}

function extractRawFromOriginalPage(html: string): string | null {
  const m = /<pre[^>]*id=["']raw_message_text["'][^>]*>([\s\S]*?)<\/pre>/i.exec(html);
  if (m) return decodeHtmlEntities(m[1]);
  if (!/<html/i.test(html.slice(0, 500)) && looksLikeMime(html)) return html;
  return null;
}

export async function fetchEmailBody(email: IEmail): Promise<IEmailBody> {
  const ids = getMessageIds(email);
  if (!ids) throw new Error('ID da mensagem não encontrado no feed.');

  const idx = email.accountIndex;
  const { ik } = await getGmailSession(idx);
  const base = `https://mail.google.com/mail/u/${idx}/`;

  const candidates = [
    `${base}?ik=${ik}&view=om&permmsgid=msg-f:${ids.dec}`,
    `${base}?ik=${ik}&view=att&th=${ids.hex}&attid=0&disp=comp&safe=1&zw`,
  ];

  for (const url of candidates) {
    const res = await gmailRequest(url, { method: 'GET' }, (r) => r.ok && !!extractRawFromOriginalPage(r.text));
    const raw = res.ok ? extractRawFromOriginalPage(res.text) : null;
    if (raw) {
      const parsed = parseMimeMessage(raw);
      return {
        ...parsed,
        emailId: email.id,
        attachments: parsed.attachments.map((a) => ({
          ...a,
          downloadUrl: `${base}?ui=2&ik=${ik}&attid=${a.partId}&permmsgid=msg-f:${ids.dec}&th=${ids.hex}&view=att&disp=safe`,
        })),
      };
    }
  }

  throw new Error('Não foi possível carregar o conteúdo do email.');
}

// ---------- Actions ----------

export async function performEmailAction(email: IEmail, action: EmailActionType): Promise<void> {
  const ids = getMessageIds(email);
  if (!ids) throw new Error('ID da mensagem não encontrado no feed.');

  const idx = email.accountIndex;
  const actionCode = ACTION_CODES[action];

  const attempt = async (forceRefresh: boolean): Promise<IRequestResult> => {
    const { ik, at } = await getGmailSession(idx, forceRefresh);
    if (!at) {
      throw new Error('Token de ação do Gmail (at) não encontrado. Abra o Gmail no navegador para autenticar.');
    }

    const rid = Math.floor(Math.random() * 1000000);
    const postBody = `act=${encodeURIComponent(actionCode)}&t=${encodeURIComponent(ids.hex)}&at=${encodeURIComponent(at)}`;
    const headers = {
      'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
      'X-Requested-With': 'XMLHttpRequest',
    };

    // 1. Standard Gmail Web Client RPC with view=up & rid
    const primaryUrl = `https://mail.google.com/mail/u/${idx}/?ui=2&ik=${ik}&rid=${rid}&view=up`;
    const res1 = await gmailRequest(
      primaryUrl,
      {
        method: 'POST',
        headers,
        body: postBody,
      },
      isActionOk
    );
    if (isActionOk(res1)) return res1;

    // 2. Secondary fallback: view=up with params in URL and body
    const secondaryUrl = `https://mail.google.com/mail/u/${idx}/?ui=2&ik=${ik}&view=up&at=${encodeURIComponent(at)}&act=${encodeURIComponent(actionCode)}&t=${encodeURIComponent(ids.hex)}`;
    const res2 = await gmailRequest(
      secondaryUrl,
      {
        method: 'POST',
        headers,
        body: postBody,
      },
      isActionOk
    );
    if (isActionOk(res2)) return res2;

    // 3. Tertiary fallback: basic HTML interface (/h/)
    const tertiaryUrl = `https://mail.google.com/mail/u/${idx}/h/?act=${encodeURIComponent(actionCode)}&t=${encodeURIComponent(ids.hex)}&at=${encodeURIComponent(at)}`;
    const res3 = await gmailRequest(
      tertiaryUrl,
      {
        method: 'POST',
        headers,
        body: postBody,
      },
      isActionOk
    );
    if (isActionOk(res3)) return res3;

    return res1.status === 405 ? (res2.status === 405 ? res3 : res2) : res1;
  };

  let res = await attempt(false);
  if (!res.ok) res = await attempt(true); // token may have expired, force session reload
  if (!res.ok) {
    throw new Error(`Falha ao executar ação no Gmail (HTTP ${res.status}). Abra o Gmail no navegador.`);
  }
}
