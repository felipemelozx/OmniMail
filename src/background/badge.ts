export async function updateBadge(totalUnread: number): Promise<void> {
  try {
    const text = totalUnread > 99 ? '99+' : totalUnread > 0 ? String(totalUnread) : '';

    await chrome.action.setBadgeText({ text });
    await chrome.action.setBadgeBackgroundColor({ color: '#EA4335' });
    if (chrome.action.setBadgeTextColor) {
      await chrome.action.setBadgeTextColor({ color: '#FFFFFF' });
    }
  } catch (err) {
    console.error('Failed to update extension badge:', err);
  }
}
