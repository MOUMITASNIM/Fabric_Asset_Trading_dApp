
'use strict';

const byId = id => document.getElementById(id);
const terms = byId('terms-form');
const filters = byId('filter-form');

let org;
let selectedId;
let assets = [];

async function api(path, data) {
    const options = data === undefined ? {} : {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    };

    const response = await fetch('/api/' + path, options);
    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.error || 'Request failed.');
    }

    return result;
}

// Lock the desk while waiting for a transaction to finish.
async function action(work) {
    const desk = document.querySelector('main');

    if (desk.inert) return;

    desk.inert = true;

    const message = byId('message');
    message.className = '';
    message.textContent = 'Working…';

    try {
        message.textContent = await work() || '';
    } catch (error) {
        message.className = 'error';
        message.textContent = error.message;
    } finally {
        desk.inert = false;
    }
}

function render() {
    const body = byId('assets');
    body.replaceChildren();

    for (const item of assets) {
        const row = body.insertRow();

        const select = document.createElement('button');
        select.type = 'button';
        select.textContent = item.id;
        select.onclick = () => choose(item.id);

        row.insertCell().append(select);

        for (const value of [
            item.description,
            item.category || 'Uncategorized',
            item.owner,
            item.status
        ]) {
            row.insertCell().textContent = value;
        }

        row.classList.toggle('selected', item.id === selectedId);
    }

    byId('empty').hidden = assets.length > 0;

    const item = assets.find(asset => asset.id === selectedId);

    byId('trade').hidden = !item;

    if (!item) return;

    byId('selected-id').textContent = item.id;
    byId('selected-state').textContent = item.status;

    byId('settlement').hidden =
        org !== 'Org1MSP' || item.status !== 'LISTED';

    terms.hidden = item.status !== 'LISTED';

    byId('cancellation').hidden =
        org !== 'Org1MSP' || item.status !== 'LISTED';

    byId('receipt').hidden = !item.transactionId;

    byId('receipt').textContent = item.transactionId
        ? 'Last transaction ' + item.transactionId
        : '';
}

function choose(id) {
    if (selectedId !== id) {
        terms.reset();
        byId('terms-result').textContent = '';
        byId('history-panel').hidden = true;
        byId('history-rows').replaceChildren();
        byId('history-empty').hidden = true;
        byId('cancel-form').reset();
    }

    selectedId = id;
    render();
}

async function refresh(preferred = selectedId) {
    const params = new URLSearchParams(
        Object.fromEntries(new FormData(filters))
    );

    assets = await api('assets?' + params.toString());

    choose(
        assets.some(item => item.id === preferred)
            ? preferred
            : assets[0]?.id
    );
}

// Load the ledger again.
byId('refresh').onclick = () => action(async () => {
    await refresh();
    return 'Ledger refreshed.';
});

// Apply the three ledger filters.
filters.onsubmit = event => {
    event.preventDefault();

    action(async () => {
        await refresh(undefined);
        return 'Ledger search completed.';
    });
};

// Clear all filters.
byId('clear-filters').onclick = () => action(async () => {
    filters.reset();
    await refresh(undefined);
    return 'Filters cleared.';
});

// Create a categorized asset.
byId('create-form').onsubmit = event => {
    event.preventDefault();

    const form = event.currentTarget;

    action(async () => {
        const data = Object.fromEntries(new FormData(form));

        await api('assets', data);

        // Clear filters so the newly created asset is visible.
        filters.reset();

        await refresh(data.id);

        form.reset();
        byId('listing').open = false;

        return 'Asset listed. Record your asking price below.';
    });
};

// Generate a random trade code.
byId('generate').onclick = () => {
    terms.elements.code.value =
        crypto.randomUUID().replaceAll('-', '');
};

// Copy the trade code.
byId('copy').onclick = () => action(async () => {
    if (!terms.elements.code.value) {
        throw new Error('Generate or enter a trade code first.');
    }

    await navigator.clipboard.writeText(
        terms.elements.code.value
    );

    return 'Trade code copied.';
});

// Record private terms.
terms.onsubmit = event => {
    event.preventDefault();

    action(async () => {
        const result = await api(
            'assets/' + selectedId + '/terms',
            {
                price: Number(terms.elements.price.value),
                code: terms.elements.code.value
            }
        );

        byId('terms-result').textContent = '';

        return result.message;
    });
};

// Read only this organization's private terms.
byId('read-terms').onclick = () => action(async () => {
    const saved = await api(
        'assets/' + selectedId + '/terms'
    );

    byId('terms-result').textContent = saved
        ? 'Your terms: ৳' + saved.price + ' · ' + saved.code
        : 'Your organization has no terms recorded.';
});

// Settle the trade.
byId('settle').onclick = () => action(async () => {
    const result = await api(
        'assets/' + selectedId + '/settle',
        {}
    );

    await refresh();

    return result.message;
});

// Cancel a listing with a reason.
byId('cancel-form').onsubmit = event => {
    event.preventDefault();

    const form = event.currentTarget;

    action(async () => {
        const data = Object.fromEntries(new FormData(form));

        const result = await api(
            'assets/' + selectedId + '/cancel',
            data
        );

        form.reset();

        await refresh();
        await loadHistory();

        return result.message;
    });
};

// Display the public audit history.
async function loadHistory() {
    if (!selectedId) {
        throw new Error('Select an asset first.');
    }

    const history = await api(
        'assets/' + selectedId + '/history'
    );

    const body = byId('history-rows');
    body.replaceChildren();

    for (const record of history) {
        const row = body.insertRow();

        for (const value of [
            record.txId,
            record.timestamp,
            record.owner,
            record.status,
            record.category || 'Uncategorized',
            record.cancelReason || '—'
        ]) {
            row.insertCell().textContent = value ?? '—';
        }
    }

    byId('history-panel').hidden = false;
    byId('history-empty').hidden = history.length > 0;

    return history.length;
}

byId('load-history').onclick = () => action(async () => {
    const count = await loadHistory();

    return count
        ? 'Loaded ' + count + ' public history record(s).'
        : 'No history records found.';
});

// Initialize the correct desk identity.
action(async () => {
    const session = await api('session');

    org = session.org;

    const seller = org === 'Org1MSP';
    const auditor = org === 'Org3MSP';

    const desk = auditor
        ? 'Org3 · Auditor desk'
        : seller
            ? 'Org1 · Seller desk'
            : 'Org2 · Buyer desk';

    byId('identity').textContent =
        desk + ' · Channel ' + session.channel + ' · ' + session.peer;

    document.querySelector('.desk-grid').hidden = auditor;
    byId('other').hidden = auditor;

    byId('desk-info').textContent = auditor
        ? 'Inspect shared ownership, category, status and public audit history.'
        : seller
            ? 'List categorized assets, record an asking price and authorize or cancel listings.'
            : 'Review categorized assets and record your purchase price.';

    byId('other').href = seller
        ? 'http://127.0.0.1:3102'
        : 'http://127.0.0.1:3101';

    byId('listing').hidden = !seller;
    byId('generate').hidden = !seller;

    await refresh();

    byId('listing').open = seller && !assets.length;
});
