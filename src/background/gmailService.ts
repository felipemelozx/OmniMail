import { IAccount, IEmail, ISettings } from '../common/types';

function decodeHtmlEntities(str: string): string {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

function extractTagContent(xml: string, tagName: string): string {
  const match = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)</${tagName}>`, 'i').exec(xml);
  return match ? decodeHtmlEntities(match[1]) : '';
}

function extractAttr(tagStr: string, attrName: string): string {
  const match = new RegExp(`${attrName}=["']([^"']*)["']`, 'i').exec(tagStr);
  return match ? decodeHtmlEntities(match[1]) : '';
}

export interface ParseResult {
  email: string;
  unreadCount: number;
  emails: IEmail[];
}

export function parseGmailAtomFeed(xml: string, accountIndex: number): ParseResult {
  const feedTitle = extractTagContent(xml, 'title');
  const fullcountStr = extractTagContent(xml, 'fullcount');
  const unreadCount = parseInt(fullcountStr, 10) || 0;

  // Extract email address from feed title:
  // e.g. "Gmail - Inbox for user@gmail.com" or "Gmail - Caixa de entrada para user@gmail.com"
  const emailRegex = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/;
  const emailMatch = emailRegex.exec(feedTitle);
  const accountEmail = emailMatch ? emailMatch[1].toLowerCase().trim() : `conta-${accountIndex}@gmail.com`;

  const emails: IEmail[] = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
  let entryMatch;

  while ((entryMatch = entryRegex.exec(xml)) !== null) {
    const entryXml = entryMatch[1];
    const id = extractTagContent(entryXml, 'id');
    const title = extractTagContent(entryXml, 'title') || '(Sem assunto)';
    const summary = extractTagContent(entryXml, 'summary');
    const issued = extractTagContent(entryXml, 'issued') || extractTagContent(entryXml, 'modified');

    // Extract author
    const authorBlockMatch = /<author>([\s\S]*?)<\/author>/i.exec(entryXml);
    let authorName = '';
    let authorEmail = '';
    if (authorBlockMatch) {
      authorName = extractTagContent(authorBlockMatch[1], 'name');
      authorEmail = extractTagContent(authorBlockMatch[1], 'email');
    }

    // Extract link
    const linkTagMatch = /<link([^>]+)\/?>/i.exec(entryXml);
    let link = `https://mail.google.com/mail/u/${accountIndex}/#inbox`;
    if (linkTagMatch) {
      const href = extractAttr(linkTagMatch[1], 'href');
      if (href) {
        link = href.replace(/&amp;/g, '&');
      }
    }

    emails.push({
      id: id || `${accountIndex}_${emails.length}_${Date.now()}`,
      accountIndex,
      accountEmail,
      title,
      summary,
      authorName: authorName || authorEmail || 'Desconhecido',
      authorEmail: authorEmail || '',
      issued: issued || new Date().toISOString(),
      link,
      isRead: false,
    });
  }

  return {
    email: accountEmail,
    unreadCount: Math.max(unreadCount, emails.length),
    emails,
  };
}

/**
 * Retrieve session cookies manually for environments with strict cookie partitioning (Firefox / Zen Browser).
 */
export async function getCookieHeader(): Promise<string> {
  try {
    if (!chrome.cookies) return '';

    const [googleCookies, mailCookies] = await Promise.all([
      chrome.cookies.getAll({ domain: '.google.com' }).catch(() => []),
      chrome.cookies.getAll({ domain: 'mail.google.com' }).catch(() => []),
    ]);

    const all = [...googleCookies, ...mailCookies];
    if (all.length === 0) return '';

    const cookieMap = new Map<string, string>();
    for (const c of all) {
      if (c && c.name && c.value) {
        cookieMap.set(c.name, c.value);
      }
    }

    return Array.from(cookieMap.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  } catch (err) {
    console.debug('Failed to read cookies header:', err);
    return '';
  }
}

/**
 * Fallback mechanism: queries open Gmail/Google tabs and requests the feed from same-origin context.
 */
async function fetchViaGmailTab(accountIndex: number): Promise<string | null> {
  try {
    if (!chrome.tabs || !chrome.scripting) return null;

    let tabs = await chrome.tabs.query({ url: '*://mail.google.com/*' });
    if (!tabs || tabs.length === 0) {
      tabs = await chrome.tabs.query({ url: '*://*.google.com/*' });
    }
    if (!tabs || tabs.length === 0) return null;

    for (const tab of tabs) {
      if (tab.id) {
        try {
          const results = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: async (idx: number) => {
              try {
                const targetUrl = `https://mail.google.com/mail/u/${idx}/feed/atom/?timestamp=${Date.now()}`;
                const res = await fetch(targetUrl, {
                  credentials: 'include',
                  headers: {
                    'Accept': 'application/atom+xml, text/xml, */*',
                  },
                });
                if (res.ok) {
                  const text = await res.text();
                  if (text.includes('<feed')) {
                    return text;
                  }
                }
              } catch {
                // Tab script fetch error
              }
              return null;
            },
            args: [accountIndex],
          });

          const xml = results?.[0]?.result;
          if (xml && typeof xml === 'string' && xml.includes('<feed')) {
            return xml;
          }
        } catch {
          // Tab may be discarded, restricted or loading
        }
      }
    }
  } catch (err) {
    console.warn('Fallback tab fetch error:', err);
  }
  return null;
}

export async function fetchAccountFeed(accountIndex: number): Promise<{
  success: boolean;
  status: 'connected' | 'unauthorized' | 'error';
  data?: ParseResult;
  error?: string;
}> {
  const url = `https://mail.google.com/mail/u/${accountIndex}/feed/atom/?timestamp=${Date.now()}`;

  try {
    const cookieHeader = await getCookieHeader();
    const headers: Record<string, string> = {
      'Accept': 'application/atom+xml, text/xml, */*',
    };
    if (cookieHeader) {
      headers['Cookie'] = cookieHeader;
    }

    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers,
    });

    if (res.ok) {
      const xmlText = await res.text();
      if (xmlText.includes('<feed') && !xmlText.includes('<!DOCTYPE html')) {
        const parsed = parseGmailAtomFeed(xmlText, accountIndex);
        return {
          success: true,
          status: 'connected',
          data: parsed,
        };
      }
    }

    // If direct fetch was blocked by CORS, 401, or cookie isolation, try the active tab bridge
    const tabXml = await fetchViaGmailTab(accountIndex);
    if (tabXml) {
      const parsed = parseGmailAtomFeed(tabXml, accountIndex);
      return {
        success: true,
        status: 'connected',
        data: parsed,
      };
    }

    if (res.status === 401) {
      return {
        success: false,
        status: 'unauthorized',
        error: 'Sessão do Gmail requer autenticação ou uma aba aberta no navegador.',
      };
    }

    return {
      success: false,
      status: res.status === 404 ? 'unauthorized' : 'error',
      error: `Erro HTTP ${res.status}: ${res.statusText}`,
    };
  } catch (err: any) {
    // Also try tab fallback on network or CORS errors
    const tabXml = await fetchViaGmailTab(accountIndex);
    if (tabXml) {
      const parsed = parseGmailAtomFeed(tabXml, accountIndex);
      return {
        success: true,
        status: 'connected',
        data: parsed,
      };
    }

    return {
      success: false,
      status: 'error',
      error: err?.message || 'Falha na conexão com o Gmail.',
    };
  }
}

export async function checkAllAccounts(settings: ISettings): Promise<{
  accounts: IAccount[];
  emails: IEmail[];
}> {
  const accounts: IAccount[] = [];
  const allEmails: IEmail[] = [];
  const seenAccountEmails = new Set<string>();
  const seenEmailIds = new Set<string>();
  const maxAccountsToProbe = 5;

  for (let i = 0; i < maxAccountsToProbe; i++) {
    const res = await fetchAccountFeed(i);

    if (res.success && res.data) {
      const email = res.data.email.toLowerCase().trim();

      // If we already detected this email on an earlier index (e.g. index 0),
      // Gmail is redirecting /u/1/ back to the default account.
      // Stop probing further accounts immediately to prevent duplicate listing!
      if (seenAccountEmails.has(email)) {
        break;
      }
      seenAccountEmails.add(email);

      const isIgnored = settings.ignoredAccounts.includes(res.data.email);

      accounts.push({
        index: i,
        email: res.data.email,
        title: `Gmail (${res.data.email})`,
        unreadCount: res.data.unreadCount,
        lastChecked: Date.now(),
        status: 'connected',
      });

      if (!isIgnored) {
        for (const emailItem of res.data.emails) {
          if (!seenEmailIds.has(emailItem.id)) {
            seenEmailIds.add(emailItem.id);
            allEmails.push(emailItem);
          }
        }
      }
    } else {
      if (i === 0) {
        accounts.push({
          index: 0,
          email: 'Nenhuma conta ativa',
          title: 'Gmail',
          unreadCount: 0,
          lastChecked: Date.now(),
          status: res.status,
          errorMessage: res.error,
        });
      }
      break;
    }
  }

  allEmails.sort((a, b) => new Date(b.issued).getTime() - new Date(a.issued).getTime());

  return { accounts, emails: allEmails };
}
