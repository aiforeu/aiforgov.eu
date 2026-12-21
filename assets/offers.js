/* Illustrative examples only. No requests, submissions or changes to business data. */
(() => {
  'use strict';
  document.querySelectorAll('[data-offer-examples]').forEach(root => {
    const tablist = root.querySelector('[data-offer-tabs]');
    const tabs = [...root.querySelectorAll('[data-offer-tab]')];
    const panels = [...root.querySelectorAll('[data-offer-panel]')];
    if (!tablist || !tabs.length || tabs.length !== panels.length ||
        tabs.some(tab => !panels.some(panel => panel.id === tab.dataset.offerTab))) return;

    // The standalone workflow page also has a quick approval on the draft.
    const draftId = root.dataset.offerDraft;
    function select(tab, remember = false) {
      tabs.forEach(item => {
        const active = item === tab;
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
      });
      panels.forEach(panel => { panel.hidden = panel.id !== tab.dataset.offerTab; });
      if (remember && draftId) history.replaceState(history.state, '', '#' + tab.dataset.offerTab);
    }

    panels.forEach(panel => {
      const stateLabel = panel.querySelector('[data-result-state]');
      const status = panel.querySelector('[data-example-status]');
      const actions = panel.querySelector('[data-example-actions]');
      const buttons = [...panel.querySelectorAll('[data-example-action]')];
      if (!stateLabel || !status || !actions || !buttons.length) return;
      const originalText = element => window.AiforeuLanguage?.sourceText(element) ?? element.textContent;
      const initialLabel = originalText(stateLabel);
      const decision = panel.querySelector('[data-decision-text]');
      const initialDecision = decision ? originalText(decision) : null;

      const draft = panel.id === draftId ? document.querySelector('[data-experience-panel="workflows"]') : null;
      const approveDraft = draft?.querySelector('[data-workflow-approve]');
      const pendingDraft = draft?.querySelector('[data-workflow-pending]');
      if (pendingDraft) pendingDraft.textContent = initialLabel;
      function decide(action, button) {
        const state = action === 'approve' ? 'approved' : action === 'query' ? 'query' : 'pending';
        panel.dataset.exampleState = state;
        if (state === 'approved') {
          stateLabel.textContent = panel.dataset.approvedLabel;
          status.textContent = panel.dataset.approvedMessage;
          if (decision) decision.textContent = draftId
            ? 'Es wurde noch nichts versendet.'
            : 'Im Beispiel freigegeben. Der nächste Schritt kann beginnen.';
        } else if (state === 'query') {
          stateLabel.textContent = 'Wartet auf Klärung';
          status.textContent = 'Rückfrage im Beispiel: Die zuständige Person klärt die offenen Angaben. Der nächste Schritt bleibt angehalten.';
          if (decision) decision.textContent = 'Rückfrage offen. Die Freigabe steht noch aus.';
        } else {
          stateLabel.textContent = initialLabel;
          status.textContent = 'Beispiel zurückgesetzt. Es wurden keine Daten verarbeitet oder übertragen.';
          if (decision) decision.textContent = initialDecision;
        }
        buttons.forEach(item => {
          const type = item.dataset.exampleAction;
          item.hidden = type === 'reset' ? state === 'pending' : state === 'approved';
        });
        if (approveDraft) {
          const approved = state === 'approved';
          approveDraft.setAttribute('aria-pressed', String(approved));
          draft.querySelector('[data-workflow-approved]').hidden = !approved;
          pendingDraft.hidden = approved;
          pendingDraft.textContent = state === 'query' ? 'Wartet auf Klärung' : initialLabel;
          // Only the control in use should announce the decision.
          if (button === approveDraft) status.textContent = '';
        }
        // If the activated control disappears, move focus to the next available action.
        if (button.hidden) buttons.find(item => !item.hidden)?.focus({ preventScroll: true });
      }
      buttons.forEach(button => button.addEventListener('click', () => decide(button.dataset.exampleAction, button)));
      if (approveDraft) {
        approveDraft.hidden = false;
        approveDraft.addEventListener('click', () => decide(
          approveDraft.getAttribute('aria-pressed') === 'true' ? 'reset' : 'approve', approveDraft
        ));
      }
      actions.hidden = false;
    });

    tabs.forEach((tab, index) => {
      const panel = panels.find(item => item.id === tab.dataset.offerTab);
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      panel.tabIndex = 0;
      tab.addEventListener('click', () => select(tab, true));
      tab.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;
        if (next === undefined) return;
        event.preventDefault();
        select(tabs[next], true);
        tabs[next].focus();
      });
    });
    tablist.setAttribute('role', 'tablist');
    tablist.hidden = false;
    function fromFragment() {
      const id = location.hash.slice(1);
      if (id === 'workflow-beispiel') {
        select(tabs.find(item => item.dataset.offerTab === draftId) || tabs[0]);
        requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' }));
        return true;
      }
      const tab = tabs.find(item => item.id === id || item.dataset.offerTab === id);
      if (!tab) return false;
      select(tab);
      // A deep link may point to a panel that was hidden at navigation time.
      requestAnimationFrame(() => tablist.scrollIntoView({ block: 'start', behavior: 'instant' }));
      return true;
    }
    if (!draftId || !fromFragment()) select(tabs[0]);
    if (draftId) window.addEventListener('hashchange', fromFragment);
    root.dataset.enhanced = 'true';
  });
})();
