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
  const accountEmail = emailMatch ? emailMatch[1] : `conta-${accountIndex}@gmail.com`;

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

export async function fetchAccountFeed(accountIndex: number): Promise<{
  success: boolean;
  status: 'connected' | 'unauthorized' | 'error';
  data?: ParseResult;
  error?: string;
}> {
  const url = `https://mail.google.com/mail/u/${accountIndex}/feed/atom?timestamp=${Date.now()}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'Accept': 'application/atom+xml, text/xml, */*',
      },
    });

    if (res.status === 401) {
      return { success: false, status: 'unauthorized', error: 'Sessão não autenticada no navegador.' };
    }

    if (!res.ok) {
      return {
        success: false,
        status: res.status === 404 ? 'unauthorized' : 'error',
        error: `Erro HTTP ${res.status}: ${res.statusText}`,
      };
    }

    const xmlText = await res.text();
    // Validate that it looks like XML and not a login HTML redirect
    if (!xmlText.includes('<feed') || xmlText.includes('<!DOCTYPE html')) {
      return { success: false, status: 'unauthorized', error: 'Login necessário no Gmail.' };
    }

    const parsed = parseGmailAtomFeed(xmlText, accountIndex);
    return {
      success: true,
      status: 'connected',
      data: parsed,
    };
  } catch (err: any) {
    return {
      success: false,
      status: 'error',
      error: err?.message || 'Falha na conexão de rede.',
    };
  }
}

export async function checkAllAccounts(settings: ISettings): Promise<{
  accounts: IAccount[];
  emails: IEmail[];
}> {
  const accounts: IAccount[] = [];
  const allEmails: IEmail[] = [];
  const maxAccountsToProbe = 5;

  for (let i = 0; i < maxAccountsToProbe; i++) {
    const res = await fetchAccountFeed(i);

    if (res.success && res.data) {
      const email = res.data.email;
      // Check if user chose to ignore this account
      const isIgnored = settings.ignoredAccounts.includes(email);

      accounts.push({
        index: i,
        email,
        title: `Gmail (${email})`,
        unreadCount: res.data.unreadCount,
        lastChecked: Date.now(),
        status: 'connected',
      });

      if (!isIgnored) {
        allEmails.push(...res.data.emails);
      }
    } else {
      // If index 0 failed, record it so user knows they need to log in to Gmail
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
      // Stop probing further accounts once an index is unauthorized
      break;
    }
  }

  // Sort emails by newest first
  allEmails.sort((a, b) => new Date(b.issued).getTime() - new Date(a.issued).getTime());

  return { accounts, emails: allEmails };
}
