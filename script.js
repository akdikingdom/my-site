/* ============================================================
   REGALIA — Site JS
   Handles: nav scroll, reveal animations, mobile nav, chat widget,
            proposal widget, contact form
   ============================================================ */

// --- NAV SCROLL ---
const nav = document.getElementById('nav');
window.addEventListener('scroll', () => {
  nav.classList.toggle('scrolled', window.scrollY > 60);
}, { passive: true });

// --- REVEAL ON SCROLL ---
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      const siblings = entry.target.parentElement.querySelectorAll('.reveal:not(.visible)');
      siblings.forEach((el, idx) => {
        setTimeout(() => el.classList.add('visible'), idx * 80);
      });
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

// --- MOBILE NAV ---
const navToggle = document.getElementById('nav-toggle');
const navLinks  = document.getElementById('nav-links');

navToggle.addEventListener('click', () => {
  const open = navLinks.classList.toggle('open');
  navToggle.setAttribute('aria-expanded', open);
  document.body.style.overflow = open ? 'hidden' : '';
});

navLinks.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => {
    navLinks.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  });
});

// --- WIDGET LAUNCHER MANAGEMENT ---
const launchers    = document.getElementById('chat-launchers');
const chatPanel    = document.getElementById('chat-panel');
const proposalPanel = document.getElementById('proposal-panel');

function showLaunchers() { launchers.classList.remove('hidden'); }
function hideLaunchers() { launchers.classList.add('hidden'); }

// --- Q&A CHAT WIDGET ---
const chatBubble = document.getElementById('chat-bubble');
const chatClose  = document.getElementById('chat-close');
const chatOpen   = document.getElementById('chat-open');
const chatInput  = document.getElementById('chat-input');
const chatSend   = document.getElementById('chat-send');
const chatMsgs   = document.getElementById('chat-messages');

function openChat() {
  hideLaunchers();
  chatPanel.classList.add('open');
  chatInput.focus();
}
function closeChat() {
  chatPanel.classList.remove('open');
  showLaunchers();
}

chatBubble.addEventListener('click', openChat);
chatOpen && chatOpen.addEventListener('click', openChat);
chatClose.addEventListener('click', closeChat);

function appendMsg(text, role, container) {
  const div = document.createElement('div');
  div.className = `chat-msg ${role}`;
  div.textContent = text;
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return div;
}

function showTyping(container) {
  const div = document.createElement('div');
  div.className = 'chat-msg bot typing';
  div.innerHTML = '<span></span><span></span><span></span>';
  container.appendChild(div);
  container.scrollTop = container.scrollHeight;
  return div;
}

async function sendChatMessage() {
  const text = chatInput.value.trim();
  if (!text) return;

  chatInput.value = '';
  chatInput.disabled = true;
  chatSend.disabled = true;
  appendMsg(text, 'user', chatMsgs);

  const typing = showTyping(chatMsgs);

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text })
    });

    typing.remove();

    if (!res.ok) throw new Error('API error');
    const data = await res.json();
    appendMsg(data.reply || 'Sorry, something went wrong.', 'bot', chatMsgs);
  } catch {
    typing.remove();
    appendMsg("I'm not available right now — please use the contact form below and we'll respond within 24 hours.", 'bot', chatMsgs);
  } finally {
    chatInput.disabled = false;
    chatSend.disabled = false;
    chatInput.focus();
  }
}

chatSend.addEventListener('click', sendChatMessage);
chatInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage(); }
});

// --- PROPOSAL WIDGET ---
const proposalOpen    = document.getElementById('proposal-open');
const proposalClose   = document.getElementById('proposal-close');
const proposalInput   = document.getElementById('proposal-input');
const proposalSend    = document.getElementById('proposal-send');
const proposalMsgs    = document.getElementById('proposal-messages');
const progressFill    = document.getElementById('proposal-progress-fill');
const progressLabel   = document.getElementById('proposal-progress-label');

let proposalHistory = [];
let proposalStarted = false;

function updateProgress(step) {
  const pct = Math.round((step / 6) * 100);
  progressFill.style.width = pct + '%';
  progressLabel.textContent = `Step ${step} of 6`;
}

function openProposal() {
  hideLaunchers();
  proposalPanel.classList.add('open');
  if (!proposalStarted) {
    proposalStarted = true;
    startProposalIntake();
  } else {
    proposalInput.focus();
  }
}
function closeProposal() {
  proposalPanel.classList.remove('open');
  showLaunchers();
}

proposalOpen.addEventListener('click', openProposal);
proposalClose.addEventListener('click', closeProposal);

async function startProposalIntake() {
  const typing = showTyping(proposalMsgs);

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: "I'd like to get a proposal.", history: [] })
    });

    typing.remove();

    if (!res.ok) throw new Error();
    const data = await res.json();

    appendMsg(data.reply || 'Let me start by learning about your situation.', 'bot', proposalMsgs);
    proposalHistory.push({ role: 'user', content: "I'd like to get a proposal." });
    proposalHistory.push({ role: 'assistant', content: data.reply });

    if (data.intake_step) updateProgress(data.intake_step);
    proposalInput.focus();
  } catch {
    typing.remove();
    appendMsg("Let me start by learning about your situation. What does your company do — industry, size, stage?", 'bot', proposalMsgs);
    updateProgress(1);
    proposalInput.focus();
  }
}

async function sendProposalMessage() {
  const text = proposalInput.value.trim();
  if (!text) return;

  proposalInput.value = '';
  proposalInput.disabled = true;
  proposalSend.disabled = true;
  appendMsg(text, 'user', proposalMsgs);

  const typing = showTyping(proposalMsgs);
  let completed = false;

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, history: proposalHistory })
    });

    typing.remove();

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || `HTTP ${res.status}`);
    }
    const data = await res.json();

    appendMsg(data.reply || 'Something went wrong — please try again.', 'bot', proposalMsgs);
    proposalHistory.push({ role: 'user', content: text });
    proposalHistory.push({ role: 'assistant', content: data.reply });

    if (data.intake_step) updateProgress(data.intake_step);

    if (data.intake_complete && data.intake_data) {
      completed = true;
      progressFill.style.width = '100%';
      progressLabel.textContent = 'Complete';
      fetch('/api/generate-proposal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intake: data.intake_data, history: proposalHistory })
      }).catch(() => {});
    }
  } catch (err) {
    typing.remove();
    console.error('Proposal API error:', err);
    appendMsg(`Something went wrong — please try again. (${err.message})`, 'bot', proposalMsgs);
  } finally {
    if (!completed) {
      proposalInput.disabled = false;
      proposalSend.disabled = false;
      proposalInput.focus();
    }
  }
}

proposalSend.addEventListener('click', sendProposalMessage);
proposalInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendProposalMessage(); }
});

// --- CONTACT FORM ---
const contactForm = document.getElementById('contact-form');
contactForm.addEventListener('submit', e => {
  e.preventDefault();
  const btn = contactForm.querySelector('button[type="submit"]');
  btn.textContent = 'Sent.';
  btn.disabled = true;
  btn.style.background = 'var(--cognac)';
  setTimeout(() => {
    btn.textContent = 'Send Enquiry';
    btn.disabled = false;
    btn.style.background = '';
    contactForm.reset();
  }, 3000);
});
