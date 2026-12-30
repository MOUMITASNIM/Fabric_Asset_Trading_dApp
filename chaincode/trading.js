
'use strict';

const { Contract } = require('fabric-contract-api');
const { KeyEndorsementPolicy } = require('fabric-shim');

const SELLER = 'Org1MSP';
const BUYER = 'Org2MSP';

function requireTrade(condition, message) {
    if (!condition) throw new Error('Trade: ' + message);
}

function assetKey(id) {
    requireTrade(
        /^[A-Z0-9][A-Z0-9-]{0,31}$/.test(id),
        'Use an asset ID of 1–32 uppercase letters, digits or hyphens.'
    );
    return 'asset:' + id;
}

async function readAsset(ctx, id) {
    const bytes = await ctx.stub.getState(assetKey(id));
    requireTrade(bytes.length, 'Asset does not exist.');
    return JSON.parse(bytes.toString());
}

function privateCollection(ctx) {
    const org = ctx.clientIdentity.getMSPID();

    requireTrade(
        org === SELLER || org === BUYER,
        'Unknown trading organization.'
    );

    requireTrade(
        org === ctx.stub.getMspID(),
        'Use a peer in your own organization for private terms.'
    );

    return '_implicit_org_' + org;
}

class AssetTrading extends Contract {

    // Org1 creates a public listing with its category.
    async CreateAsset(ctx, id, description, category) {
        requireTrade(
            ctx.clientIdentity.getMSPID() === SELLER,
            'Only Org1 can list assets.'
        );

        const key = assetKey(id);

        requireTrade(
            typeof description === 'string' &&
            description.trim().length > 0 &&
            description.length <= 100,
            'Enter a description of 1–100 characters.'
        );

        requireTrade(
            typeof category === 'string' &&
            category.trim().length > 0 &&
            category.trim().length <= 40,
            'Enter a category of 1–40 characters.'
        );

        requireTrade(
            !(await ctx.stub.getState(key)).length,
            'Asset ID already exists.'
        );

        const asset = {
            id,
            description: description.trim(),
            category: category.trim(),
            cancelReason: '',
            owner: SELLER,
            status: 'LISTED'
        };

        await ctx.stub.putState(
            key,
            Buffer.from(JSON.stringify(asset))
        );

        // Public asset updates require both trading organizations.
        const policy = new KeyEndorsementPolicy();
        policy.addOrgs('PEER', SELLER, BUYER);

        await ctx.stub.setStateValidationParameter(
            key,
            policy.getPolicy()
        );
    }

    // Original method retained for compatibility.
    async ListAssets(ctx) {
        const assets = [];

        for await (
            const entry of ctx.stub.getStateByRange('asset:', 'asset;')
        ) {
            assets.push(JSON.parse(entry.value.toString()));
        }

        return JSON.stringify(assets);
    }

    // Filter the public ledger by ID, category and status.
    async FilterAssets(ctx, id, category, status) {
        const searchId = (id || '').trim();
        const searchCategory = (category || '').trim().toLowerCase();
        const searchStatus = (status || '').trim().toUpperCase();

        if (searchId) assetKey(searchId);

        requireTrade(
            !searchStatus ||
            ['LISTED', 'CANCELLED', 'SETTLED'].includes(searchStatus),
            'Invalid status filter.'
        );

        const assets = [];

        for await (
            const entry of ctx.stub.getStateByRange('asset:', 'asset;')
        ) {
            const asset = JSON.parse(entry.value.toString());

            if (searchId && asset.id !== searchId) continue;

            if (
                searchCategory &&
                (asset.category || '').toLowerCase() !== searchCategory
            ) continue;

            if (searchStatus && asset.status !== searchStatus) continue;

            assets.push(asset);
        }

        return JSON.stringify(assets);
    }

    // Existing ReadOwner functionality retained.
    async ReadOwner(ctx, id) {
        const asset = await readAsset(ctx, id);

        return JSON.stringify({
            id: asset.id,
            owner: asset.owner
        });
    }

    async ReadAsset(ctx, id) {
        return JSON.stringify(await readAsset(ctx, id));
    }

    // Cancel an unsold listing. Only its current Org1 owner may do so.
    async CancelAsset(ctx, id, reason) {
        requireTrade(
            ctx.clientIdentity.getMSPID() === SELLER,
            'Only Org1 can cancel a listing.'
        );

        const asset = await readAsset(ctx, id);

        requireTrade(
            asset.owner === SELLER,
            'Only the current Org1 owner can cancel this listing.'
        );

        requireTrade(
            asset.status === 'LISTED',
            'Only listed assets can be cancelled.'
        );

        requireTrade(
            typeof reason === 'string' &&
            reason.trim().length > 0 &&
            reason.trim().length <= 250,
            'Enter a cancellation reason of 1–250 characters.'
        );

        asset.status = 'CANCELLED';
        asset.cancelReason = reason.trim();
        asset.transactionId = ctx.stub.getTxID();

        await ctx.stub.putState(
            assetKey(id),
            Buffer.from(JSON.stringify(asset))
        );
    }

    // Public chronological history. Only explicitly permitted fields
    // are returned; private prices and trade codes are never accessed.
    async AuditHistory(ctx, id) {
        const key = assetKey(id);
        const iterator = await ctx.stub.getHistoryForKey(key);
        const history = [];

        try {
            while (true) {
                const result = await iterator.next();

                if (result.done) break;

                const entry = result.value;

                if (entry.isDelete || !entry.value.length) continue;

                const asset = JSON.parse(entry.value.toString());

                const seconds = Number(
                    entry.timestamp.seconds.toString()
                );

                const nanos = Number(entry.timestamp.nanos || 0);

                history.push({
                    txId: entry.txId,
                    timestamp: new Date(
                        seconds * 1000 + nanos / 1000000
                    ).toISOString(),
                    owner: asset.owner || null,
                    status: asset.status || null,
                    category: asset.category || null,
                    cancelReason: asset.cancelReason || null
                });
            }
        } finally {
            await iterator.close();
        }

        history.reverse();

        return JSON.stringify(history);
    }

    async RecordTerms(ctx, id) {
        const collection = privateCollection(ctx);
        const asset = await readAsset(ctx, id);

        requireTrade(
            asset.status === 'LISTED',
            'Only listed assets can record private terms.'
        );

        const input = ctx.stub.getTransient().get('terms');

        requireTrade(
            input && input.length <= 256,
            'Private terms are required.'
        );

        const { price, code } = JSON.parse(input.toString());

        requireTrade(
            Number.isSafeInteger(price) && price > 0,
            'Enter a positive whole-number price.'
        );

        requireTrade(
            typeof code === 'string' && /^[a-f0-9]{32}$/.test(code),
            'Enter the 32-character trade code.'
        );

        const terms = Buffer.from(
            JSON.stringify({ id, price, code })
        );

        await ctx.stub.putPrivateData(collection, id, terms);
    }

    async ReadMyTerms(ctx, id) {
        await readAsset(ctx, id);

        const terms = await ctx.stub.getPrivateData(
            privateCollection(ctx),
            id
        );

        return terms.length ? terms.toString() : 'null';
    }

    async SettleTrade(ctx, id) {
        const asset = await readAsset(ctx, id);

        requireTrade(
            asset.status === 'LISTED',
            'Only listed assets can be settled.'
        );

        requireTrade(
            ctx.clientIdentity.getMSPID() === asset.owner,
            'Only the current owner can settle.'
        );

        const ask = await ctx.stub.getPrivateDataHash(
            '_implicit_org_' + SELLER,
            id
        );

        const bid = await ctx.stub.getPrivateDataHash(
            '_implicit_org_' + BUYER,
            id
        );

        requireTrade(
            ask && ask.length && bid && bid.length,
            'Both organizations must record terms.'
        );

        requireTrade(
            Buffer.from(ask).equals(Buffer.from(bid)),
            'Price or trade code differs. Ownership is unchanged.'
        );

        asset.owner = BUYER;
        asset.status = 'SETTLED';
        asset.transactionId = ctx.stub.getTxID();

        await ctx.stub.putState(
            assetKey(id),
            Buffer.from(JSON.stringify(asset))
        );
    }
}

module.exports = AssetTrading;
