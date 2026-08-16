// VIVA Content Script
console.log('[VIVA Content Script] Active on page:', window.location.href);

// Listen for targeted highlights or messages
window.addEventListener('message', (event) => {
  if (event.data && event.data.source === 'VIVA_ACTION') {
    console.log('[VIVA Content] Target event:', event.data);
  }
});
