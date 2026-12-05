const form = document.querySelector('#order');
const redeem = document.querySelector('#redeem');
const details = document.querySelector('#details');
let mode = 'sample';
let ticket = null;
let revision = 0;

function show(title, message) {
  document.querySelector('#decision').textContent = title;
  document.querySelector('#summary').textContent = message;
  details.replaceChildren();
}
function invalidate() {
  revision++;
  ticket = null;
  redeem.hidden = true;
  show('Awaiting transfer', 'Verify an order to generate its receipt.');
}
form.addEventListener('input', invalidate);
for (const id of ['sample', 'live']) {
  document.getElementById(id).onclick = () => {
    if (mode === id) return;
    mode = id;
    invalidate();
    form.elements.transaction.readOnly = mode === 'sample';
    if (mode === 'sample') form.reset();
    for (const name of ['sample', 'live']) {
      document.getElementById(name).setAttribute('aria-pressed', name === mode);
    }
  };
}
function node(tag, text) {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}
function receipt(data) {
  const matched = data.decision === 'match';
  show(matched ? 'Payment matches' : 'Hold order', data.source + ' · Hedera testnet');
  const list = document.createElement('ul');
  for (const [check, passed] of Object.entries(data.checks)) {
    const item = node('li', check);
    const status = node('strong', passed ? 'Pass' : 'Failed');
    if (!passed) status.className = 'failed';
    item.append(status);
    list.append(item);
  }
  const facts = document.createElement('dl');
  for (const [label, value] of [['Recipient', data.recipient], ['Net credit (tinybars)', data.credited_tinybars], ['Consensus timestamp', data.consensus]]) {
    facts.append(node('dt', label), node('dd', value));
  }
  const link = node('a', 'View transaction on HashScan ↗');
  link.href = data.hashscan;
  link.target = '_blank';
  link.rel = 'noopener';
  details.append(list, facts, link);
}
async function submit(event) {
  event.preventDefault();
  const active = event.currentTarget;
  const paying = active === redeem;
  const body = Object.fromEntries(new FormData(active));
  if (paying) body.ticket = ticket;
  else invalidate();
  const version = ++revision;
  const button = active.querySelector('button.primary');
  button.disabled = true;
  show('Checking transfer…', paying || mode === 'live' ? 'Reading Hedera testnet records.' : 'Reading the recorded transaction.');
  try {
    const path = paying ? 'redeem' : mode === 'sample' ? 'sample' : 'verify';
    const resp = await fetch('/api/' + path, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
    });
    const data = await resp.json();
    if (version !== revision) return;
    if (resp.status === 402 && data.ticket) {
      ticket = data.ticket;
      redeem.hidden = false;
      redeem.reset();
      document.querySelector('#instructions').textContent = 'Send ' + data.fee_hbar + ' testnet HBAR to ' + data.recipient + ' with the exact memo ' + data.memo + '.';
      show('Invoice issued', 'Redeem the service payment below the order form.');
    } else if (resp.ok) {
      receipt(data);
      redeem.hidden = true;
    } else {
      show('Verification pending', data.error);
    }
  } catch {
    if (version === revision) show('Service unavailable', 'Could not reach the verifier. Please retry.');
  } finally {
    button.disabled = false;
  }
}
form.addEventListener('submit', submit);
redeem.addEventListener('submit', submit);
