# Fabric Asset Trading DApp
## Asset Trading Extension: Filtering, Cancellation & Audit History

**Course: CSE446** --
**Project:** Hyperledger Fabric – Blockchain and Cryptocurrencies   
**Repository:** [MOUMITASNIM/Fabric_Asset_Trading_dApp](https://github.com/MOUMITASNIM/Fabric_Asset_Trading_dApp)

---

## 1. Project Overview

The Fabric Asset Trading DApp is a permissioned blockchain application built using Hyperledger Fabric. It enables organizations to list assets, negotiate private trading agreements, transfer ownership, and independently verify public asset records.

This project extends the original Fabric Asset Trading application by implementing three additional capabilities:

1. **Categorized Asset Listing and Shared Ledger Filtering**
2. **Listing Cancellation with Organization-Based Authorization**
3. **Chronological Public Asset Audit History**

The extension preserves the existing private-price trading workflow between Org1MSP (Seller) and Org2MSP (Buyer), while allowing Org3MSP (Auditor) to inspect public asset information and transaction history without accessing confidential trading agreements.

The application uses a shared Fabric channel, organization-specific identities, chaincode validation, and private data collections to maintain transparency and confidentiality.

## 2. Project Objectives

The main objectives of this extension are:

- Add asset categories to newly created public asset records.
- Enable users across all three organization desks to search and filter the Shared Ledger.
- Allow the authorized asset owner to cancel an unsold listing.
- Require a cancellation reason and preserve it on the public ledger.
- Prevent unauthorized organizations from cancelling listings.
- Prevent cancelled or settled assets from being cancelled again.
- Reject private-term recording and trade settlement for cancelled assets.
- Provide chronological asset history to channel members.
- Keep private prices and trade codes out of public records and audit history.
- Preserve the existing private-price agreement and ownership-transfer workflow.

## 3. Technology Stack

| Technology | Purpose |
|---|---|
| Hyperledger Fabric 2.5 | Permissioned blockchain network |
| Fabric CA | Organization identity enrollment |
| JavaScript | Chaincode and application logic |
| Node.js | Backend runtime |
| Express.js | REST API |
| Fabric Gateway | Communication between application servers and Fabric peers |
| HTML5 | Application structure |
| CSS3 | User interface styling |
| JavaScript (Frontend) | Browser-side application functionality |
| CouchDB | World state database for Org1 and Org2 peers |
| LevelDB | World state database for Org3 peer |
| Docker | Containerized Fabric network |
| npm | Dependency management and testing |

## 4. Network Architecture

The application operates on a shared Fabric channel named `mychannel`.

Three organizations participate in the network, each with its own MSP identity and peer.

| Organization | Role | Responsibilities |
|---|---|---|
| Org1MSP | Seller | Create categorized listings, view assets, cancel eligible listings, and record private asking terms |
| Org2MSP | Buyer | View and filter assets, record private buying terms, and receive ownership after successful settlement |
| Org3MSP | Auditor | View public asset records and chronological audit history |

### Application Access

| Organization Desk | Local Address |
|---|---|
| Org1 Seller | http://127.0.0.1:3101 |
| Org2 Buyer | http://127.0.0.1:3102 |
| Org3 Auditor | http://127.0.0.1:3103 |

Each desk communicates with its corresponding organization's peer through its Express server and Fabric Gateway identity.

### Network Architecture Flow

```text
                  Hyperledger Fabric
                       mychannel
                          |
          +---------------+---------------+
          |               |               |
       Org1MSP          Org2MSP          Org3MSP
        Seller           Buyer           Auditor
          |               |               |
      Peer 0          Peer 0          Peer 0
          |               |               |
      CouchDB          CouchDB           LevelDB
          |               |               |
      Express           Express          Express
      Server            Server           Server
       :3101             :3102            :3103
          |               |               |
     Seller Desk      Buyer Desk       Auditor Desk
```

Org1 and Org2 participate in private trading agreements and the required settlement endorsements. Org3 participates in public ledger queries and audit operations.

## 5. Implemented Features

### 5.1 Categorized Asset Listing

The original asset listing functionality has been extended to include an asset category.

Org1MSP can create a new listing by providing:

- Asset ID
- Asset description
- Asset category

The category is stored as part of the public asset record.

The updated asset structure includes:

| Field | Description |
|---|---|
| `id` | Unique asset identifier |
| `description` | Description of the asset |
| `category` | Asset classification |
| `owner` | Current owning organization |
| `status` | Current asset status |
| `cancelReason` | Reason provided when a listing is cancelled |

Example of a public asset record:

```json
{
  "id": "ASSET-001",
  "description": "University laboratory equipment",
  "category": "Electronics",
  "owner": "Org1MSP",
  "status": "LISTED"
}
```

The `cancelReason` field is populated when a listing is cancelled.

### 5.2 Shared Ledger Search and Filtering

A Shared Ledger filtering interface has been implemented on all three organization desks.

Users can filter public asset records using:

1. Asset ID
2. Category
3. Status

The supported status values are:

| Status | Meaning |
|---|---|
| `LISTED` | The asset is available for trading |
| `CANCELLED` | The seller has withdrawn the listing |
| `SETTLED` | The ownership transfer has been completed |

The filtering functionality is implemented in the chaincode and exposed through the REST API.

Category matching is case-insensitive.

All three organization desks retrieve the public ledger information through their respective Fabric peers.

### 5.3 Listing Cancellation

A cancellation mechanism has been added to the Org1 Seller desk.

The current owner can cancel an unsold asset by providing a cancellation reason.

The cancellation operation updates the public ledger record:

- Asset status changes from `LISTED` to `CANCELLED`.
- The supplied reason is stored in `cancelReason`.
- The updated asset record is committed to the channel ledger.
- The transaction becomes available for public audit history.

#### Cancellation Authorization Rules

| Condition | Expected Result |
|---|---|
| Org1MSP cancels an asset it owns with `LISTED` status | Allowed |
| Org2MSP attempts cancellation | Rejected |
| Org3MSP attempts cancellation | Rejected |
| An organization other than the current owner attempts cancellation | Rejected |
| Cancellation is requested without a valid reason | Rejected |
| Asset is already `SETTLED` | Rejected |
| Asset is already `CANCELLED` | Rejected |

The cancellation restrictions are enforced by chaincode, not only by frontend visibility.

The Seller desk displays the cancellation action for eligible listed assets. The Buyer and Auditor desks do not provide seller cancellation controls.

### 5.4 Cancelled Asset Trading Restrictions

A cancelled listing cannot continue through the private trading workflow.

The chaincode enforces the following restrictions:

- Recording private terms on a cancelled asset is rejected.
- Settling a cancelled asset is rejected.
- A cancelled asset cannot be cancelled again.
- A settled asset cannot be cancelled.

These conditions protect the consistency of the asset lifecycle.

### 5.5 Private Price Agreement

The existing private-price trading functionality has been preserved.

Org1MSP and Org2MSP maintain separate private trading agreements.

Each organization records its own:

- Agreed price
- Trade code

Private information is stored in the corresponding organization-specific implicit private data collection.

The public channel stores the public asset information and the necessary transaction records, rather than exposing the actual private prices and trade codes.

Settlement requires the private agreement hashes to match.

The Auditor organization can inspect the public asset record without receiving the private trading agreements.

### 5.6 Secure Ownership Settlement

The existing ownership-transfer workflow remains part of the application.

The settlement process requires:

1. A valid listed asset.
2. Private terms recorded by the participating trading organizations.
3. Matching private agreement hashes.
4. The required endorsements from Org1MSP and Org2MSP.

When settlement succeeds:

- The asset owner changes to Org2MSP.
- The status changes to `SETTLED`.
- A transaction ID is recorded.
- The public result becomes available to all channel members.

Payment processing is outside the scope of this application. The settlement operation transfers the public ledger record of ownership.

### 5.7 Public Asset Audit History

A public audit history feature has been implemented for all three organization desks.

It allows channel members, especially Org3MSP, to inspect the chronological history of an asset throughout its lifecycle.

The history is retrieved from the Fabric ledger using the chaincode history query.

The audit history displays:

| Field | Description |
|---|---|
| `txId` | Blockchain transaction identifier |
| `timestamp` | Transaction timestamp |
| `owner` | Asset owner at that point in history |
| `status` | Asset status at that point in history |
| `category` | Asset category |
| `cancelReason` | Cancellation reason, if recorded |

The history is presented in chronological order, from the earlier transaction to the later transaction.

For example, an asset that is created and subsequently cancelled has a history similar to:

| Transaction | Owner | Status | Category |
|---|---|---|---|
| Initial listing | Org1MSP | LISTED | Electronics |
| Cancellation | Org1MSP | CANCELLED | Electronics |

The cancellation reason appears in the cancellation transaction.

**Privacy protection:** The audit history exposes public asset information only. Private prices, trade codes, and confidential trading agreements are not returned by the history query.

## 6. Organization-Based Access Control

The application uses Fabric organization identities and chaincode authorization rules to control operations.

| Operation | Org1 Seller | Org2 Buyer | Org3 Auditor |
|---|---|---|---|
| View Shared Ledger | Yes | Yes | Yes |
| Filter by ID, category and status | Yes | Yes | Yes |
| Create asset listing | Yes | No | No |
| Cancel eligible listing | Yes | No | No |
| Read public asset history | Yes | Yes | Yes |
| Record private terms | Own agreement | Own agreement | No |
| Access private trading terms | Own agreement | Own agreement | No |
| Participate in settlement | Authorized seller | Authorized buyer | No |

The frontend hides controls that are not applicable to an organization. The chaincode also validates the requesting organization's identity and the asset's state, providing backend enforcement of the restrictions.

## 7. Application Architecture

The application consists of three primary layers.

### 7.1 Chaincode Layer

File: `chaincode/trading.js`

The chaincode manages the asset lifecycle and validates blockchain operations.

The extension includes:

- Categorized asset creation.
- Shared Ledger filtering.
- Listing cancellation.
- Cancellation authorization.
- Asset status validation.
- Rejection of private terms and settlement for cancelled assets.
- Chronological asset history retrieval.

The existing private-price and ownership-transfer functionality is preserved.

### 7.2 REST API Layer

File: `server/routes.js`

The Express REST API connects the browser application to the Fabric network.

It exposes routes for:

- Asset creation.
- Public asset queries.
- Asset filtering.
- Owner queries.
- Listing cancellation.
- Audit history.
- Private trading terms.
- Ownership settlement.

New routes reuse the existing Fabric Gateway connection, identity loading, and contract read/submit patterns.

### 7.3 Frontend Layer

Files:

- `public/index.html`
- `public/app.js`

The frontend provides the organization-specific dashboards and user interactions.

The extension includes:

- Category input in the listing form.
- Shared Ledger search and filtering controls.
- Asset status display.
- Seller-side cancellation interface.
- Cancellation reason input.
- Asset audit history view.
- Organization-specific control visibility.

The existing private trading interface remains available.

## 8. Project Structure

```text
Fabric_Asset_Trading_dApp/
│
├── chaincode/
│   ├── trading.js
│   ├── index.js
│   ├── package.json
│   └── package-lock.json
│
├── server/
│   ├── routes.js
│   ├── gateway.js
│   ├── start.js
│   └── auditor.js
│
├── public/
│   ├── index.html
│   ├── app.js
│   └── style.css
│
├── scripts/
│   ├── network.sh
│   ├── deploy.sh
│   ├── auditor.sh
│   ├── channel.sh
│   ├── members.sh
│   ├── paths.sh
│   ├── pause.sh
│   └── select-network.sh
│
├── test/
│   ├── contract.test.js
│   └── live.test.js
│
├── Screenshots/
│
├── _readme-image/
│
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

The `scripts/` directory and network configuration are retained from the original project. They were not modified as part of the extension.

The `Screenshots/` directory contains the application and implementation evidence.

Generated runtime data and installed dependencies are excluded from the GitHub repository.

## 9. Installation and Execution

### 9.1 Prerequisites

The project requires an Ubuntu environment with:

- Git
- Docker Engine
- Docker Compose
- Node.js 22.12 or later
- npm
- Hyperledger Fabric 2.5 binaries
- Fabric CA tools
- Fabric Samples configuration

The existing Fabric lab environment is expected to be available.

The project scripts expect the Fabric Samples installation at:

```bash
$HOME/fabric-lab/fabric-samples
```

If Fabric Samples are installed in another location, configure the path according to the existing project scripts.

### 9.2 Clone the Repository

```bash
git clone https://github.com/MOUMITASNIM/Fabric_Asset_Trading_dApp.git

cd Fabric_Asset_Trading_dApp
```

### 9.3 Install Dependencies

```bash
npm ci
npm ci --prefix chaincode
```

### 9.4 Select the Trading Network

Preview the network selection:

```bash
bash scripts/select-network.sh trading
```

If the preview requires a network handoff, apply it:

```bash
bash scripts/select-network.sh trading --apply
```

Use the existing project-managed network workflow. Do not replace the provided network scripts with an alternative setup.

### 9.5 Start the Fabric Network

```bash
npm run network
```

### 9.6 Deploy the Chaincode

```bash
npm run deploy
```

### 9.7 Join the Auditor Organization

```bash
npm run auditor:join
```

Verify the channel membership:

```bash
npm run channel:members
```

The channel should include:

```text
Org1MSP
Org2MSP
Org3MSP
```

### 9.8 Start the Application

Open a terminal in the project directory and run:

```bash
npm start
```

This starts the Org1 Seller and Org2 Buyer desks.

Open a separate terminal and run:

```bash
npm run auditor
```

This starts the Org3 Auditor desk.

Access the application through the local addresses listed in Section 4.

### 9.9 Pause the Network

When finished, stop the application server processes with `Ctrl+C` in their respective terminals.

Then run:

```bash
npm run pause
```

This uses the existing project pause workflow and preserves the network's ledger data.

To resume the same network, use the existing commands in order:

```bash
npm run network
npm run deploy
npm run auditor:join
```

Then start the application servers again.

## 10. REST API Overview

The REST API exposes the following application operations.

| HTTP Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/assets` | Retrieve public assets and apply filters |
| GET | `/api/assets/:id` | Retrieve an individual asset |
| GET | `/api/assets/:id/owner` | Retrieve the current owner |
| GET | `/api/assets/:id/history` | Retrieve chronological public asset history |
| POST | `/api/assets` | Create a categorized asset listing |
| POST | `/api/assets/:id/cancel` | Cancel an eligible listing |
| GET | `/api/assets/:id/terms` | Read the current organization's private terms |
| POST | `/api/assets/:id/terms` | Record private trading terms |
| POST | `/api/assets/:id/settle` | Submit an ownership settlement request |

### Filtering Example

The public asset listing endpoint supports filtering by asset ID, category, and status.

Example:

```bash
curl -s \
"http://127.0.0.1:3101/api/assets?id=ASSET-001&category=Electronics&status=LISTED"
```

### Audit History Example

```bash
curl -s \
"http://127.0.0.1:3103/api/assets/ASSET-001/history"
```

The audit endpoint returns public transaction history without private trading information.

## 11. Testing and Verification

The project was checked through syntax validation, automated tests, API requests, and browser-based verification.

### 11.1 Syntax Validation

The following JavaScript files were checked:

```bash
node --check chaincode/trading.js
node --check server/routes.js
node --check public/app.js
```

All syntax checks passed.

### 11.2 Automated Tests

The project's automated test suite was executed:

```bash
npm test
```

The following four tests passed:

| Test | Result |
|---|---|
| Reject malformed private prices and trade codes | PASS |
| Restrict private terms to the signing organization's peer | PASS |
| Reject settlement when trade codes differ, even at the same price | PASS |
| Allow Org3 to read public ownership while restricting unauthorized operations | PASS |

**Final automated test result:**

```text
tests 4
pass 4
fail 0
```

### 11.3 Git Diff Validation

The following validation was also performed:

```bash
git diff --check
```

No whitespace errors were reported.

### 11.4 Feature Verification

The implemented extension was checked across the three organization desks.

| Feature | Verification |
|---|---|
| Categorized asset listing | Implemented |
| Asset ID filtering | Verified |
| Category filtering | Verified |
| Status filtering | Verified |
| Filtering on Org1, Org2 and Org3 | Verified |
| Seller cancellation with reason | Implemented and demonstrated |
| Org1-only cancellation authorization | Enforced by chaincode |
| Rejection of repeated or invalid cancellation | Enforced by chaincode |
| Rejection of terms and settlement for cancelled assets | Enforced by chaincode |
| Chronological public audit history | Verified |
| Audit history on all three desks | Verified |
| Private prices and trade codes excluded from audit history | Verified |

The same public asset-filtering result was obtained from the three organization APIs. The audit history was also checked through the Seller, Buyer, and Auditor interfaces.

## 12. Screenshots and Evidence

The project contains a `Screenshots/` directory with implementation and application evidence.

The screenshots document the organization dashboards and the implemented features.

They are included in the repository to support project review and demonstration.

Browse the [Screenshots directory](Screenshots/) to view the available evidence.

## 13. Assignment Scope and Modification Boundaries

The extension follows the scope specified in the assignment PDF.

Only the following four application files were modified for the extension:

| Application Layer | Modified File |
|---|---|
| Chaincode | `chaincode/trading.js` |
| REST API | `server/routes.js` |
| Frontend | `public/index.html` |
| Frontend | `public/app.js` |

The following were retained without modification:

- `scripts/`
- Docker configuration
- Fabric network configuration
- Certificate Authorities
- Channel policies
- `.runtime/`

The original Fabric Gateway integration and organization identity-loading mechanisms were reused.

## 14. Privacy and Security Considerations

This application demonstrates the separation of public ledger information from confidential organization-specific trading data.

Important security properties include:

- Fabric organization identities determine which operations are authorized.
- Chaincode validates the caller and asset status.
- Listing cancellation is restricted to the authorized seller.
- Private agreements remain in organization-specific implicit collections.
- Public audit history exposes only the specified public asset fields.
- Ownership settlement requires the appropriate trading-organization endorsements.
- The auditor can inspect public history without receiving confidential trade details.

The application does not implement external payment processing.

## 15. Conclusion

The Fabric Asset Trading Extension enhances the original blockchain trading application with categorized asset management, Shared Ledger filtering, controlled listing cancellation, and chronological public audit history.

The completed implementation preserves the original private-price trading workflow between Org1MSP and Org2MSP while extending public visibility for all channel members, including Org3MSP.

The project demonstrates how Hyperledger Fabric can support permissioned enterprise asset trading through organization-based authorization, private data collections, shared ledger records, and verifiable transaction history.

---

**Project Repository:** [https://github.com/MOUMITASNIM/Fabric_Asset_Trading_dApp](https://github.com/MOUMITASNIM/Fabric_Asset_Trading_dApp)

**Project Status:** Assignment extension implemented and core functionality verified.
