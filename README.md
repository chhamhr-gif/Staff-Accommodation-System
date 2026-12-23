# Staff Accommodation System

កម្មវិធីគ្រប់គ្រងបន្ទប់ស្នាក់នៅបុគ្គលិកឋានសួគ៌គីរីរម្យ

A Khmer and English web app for staff housing. The phone layout has a bottom navigation bar. Desktop uses a sidebar. The language can be changed before or after sign-in.

## ការចាប់ផ្ដើមប្រើប្រាស់

1. ចូលដោយប្រើឈ្មោះអ្នកប្រើ និងពាក្យសម្ងាត់បណ្ដោះអាសន្នដែល HR ផ្តល់ជូន។ បង្កើតពាក្យសម្ងាត់ថ្មីយ៉ាងតិច ១២ តួអក្សរ រួចចូលម្តងទៀត។
2. ប្រធាន HR បន្ថែមភូមិ អគារ លេខបន្ទប់ និងចំណុះក្នុង «គ្រប់គ្រងបន្ទប់»។ បង្កើតគណនីក្នុង «គណនីបុគ្គលិក»។
3. ចូល «សំណើ» ដើម្បីដាក់សំណើចូលស្នាក់នៅ។ HR ពិនិត្យសំណើ រួចប្រធាន HR ជ្រើសរើសបន្ទប់ និងអនុម័ត។
4. ក្នុង «គ្រប់គ្រងសោ» កត់ត្រាការប្រគល់សោ និងសងសោ។ ត្រូវដោះស្រាយសោដែលនៅសល់ មុននឹងផ្លាស់បន្ទប់ ឬចាកចេញ។
5. សម្រាប់ការជួសជុល បុគ្គលិកបញ្ចូលរូបមុនជួសជុល។ ជាងដែលបានចាត់តាំងបញ្ចូលកំណត់ហេតុ និងរូបក្រោយជួសជុល។ អ្នកស្នើសុំអាចបិទសំណើ ឬបើកសំណើឡើងវិញ។

## Access and operations

| Role | Access |
| --- | --- |
| HR Manager | Create, disable and reset accounts, manage rooms, review and approve requests, assign technicians, inspect recent activity and connect Google exports |
| HR Officer | Manage rooms, review or reject requests, manage keys and inventory, view residents and export reports |
| Staff | Request housing and view personal stays, keys, requests and room inventory. View availability in their own village. |
| Technician | Staff access plus assigned repair jobs and completion photos |

HR can submit a request for an employee. The review and approval are separate actions. A manager can also perform the review. Capacity includes additional family members. Check-in, transfer and check-out happen on final approval. A failed transfer leaves the original stay intact. The room categories are labels for HR to consider during placement.

New passwords are set at first sign-in. Temporary passwords expire after seven days. Sessions expire after eight hours, or fifteen minutes during initial password change. There is no public registration. Managers should retain a second authorized manager for recovery. A manager can reset another account, ending its sessions. Never put live credentials, Google export scripts, employee data or photos into Git.

## Data and photos

Cloudflare D1 holds the operational data and compressed JPEG photos. The browser resizes each submitted image to at most 1,400 pixels on its longer edge before upload. Private request photos require a session with the appropriate role or a valid export token. Only use the designated private Google account and folder.

For the Google account owner, open **Data & photos** in the app using an HR Manager account. Use the **Google Sheets** and **Google Drive** links to confirm the destinations before connecting.

1. Choose **Generate private script**, confirm and copy the generated script. Generating a replacement revokes the previous export key.
2. Open [a private Apps Script project](https://script.google.com/home/projects/create) under the Google account that owns both destinations, replace the starter code and save.
3. Select **install** and choose **Run**. Review the permissions and authorize the script. It writes the first snapshot and creates a 15-minute trigger. Never publish this script or add editors to it.
4. Check **Overview** for the latest sync time and the **Photos** tab for Drive links. An individual sync will add up to 30 missing photos. More will follow on subsequent runs.
5. Use **Disconnect** to revoke the export token. Remove the trigger in Apps Script if you discontinue syncing. Existing copies in Drive remain under the owner's control.

Synchronization is one-way. Make changes in the app. Each snapshot replaces generated rows in Rooms, Residents, Stays, Requests, Keys, Inventory and Photos. Preserve the column headers in `server/sheets.json`. The Overview tab stores the sync time and four totals in B4 through B8. The Reports screen also downloads CSV files. Account secrets and session data are excluded from exports.

## Development

Use Node.js 24 and npm. Run the following commands from the repository root.

```sh
npm ci
npm run build
npm test
```

For local testing, set three private shell environment variables. Use a separate development account and keep the pepper stable between local runs.

```sh
export LOCAL_ADMIN=manager
read -rs -p 'Local password (12 or more characters) ' LOCAL_PASSWORD
export LOCAL_PASSWORD
read -rs -p 'Local random secret (32 or more characters) ' LOCAL_PEPPER
export LOCAL_PEPPER
npm start
```

Open [the local app](http://127.0.0.1:4173). The development server binds to loopback and creates an isolated SQLite database on first use. It does not connect to the operational database. Tests use isolated in-memory databases and fake records. Rebuild after changing the frontend.

## Deployment

The code builds the browser bundle in `dist/` and the Cloudflare ES module in `.wrangler/worker.mjs`. The deployed Worker handles the app and API on the same origin. For a new installation, provision a D1 database and apply `server/schema.sql`. Store a high-entropy secret as the Worker secret `PEPPER` before provisioning accounts. Changing the pepper would invalidate password verifiers. Never expose it to the client. The Worker requires the following bindings.

| Name | Type | Usage |
| --- | --- | --- |
| DB | D1 | Database |
| ASSETS | Static assets | Serve dist, with the Worker running first |
| PEPPER | Secret | Password verifier |
| PUBLIC_BASE | Variable | HTTPS origin of the Worker without trailing slash |
| SHEET_ID | Variable | Destination spreadsheet ID |
| FOLDER_ID | Variable | Restricted photo folder ID |
| UI_ORIGIN | Optional variable | Exact HTTPS origin of a separate Vercel deployment |

Keep database identifiers in a private deployment configuration. For a fresh database, provision the first HR Manager through a trusted administrative process using `credential` and `verifier` in `server/password.mjs`, a random per-user salt and a temporary-password expiry expressed in Unix milliseconds. The live installation already has an initial account.

Vercel is configured to build the frontend and rewrite API requests to the Worker. Automatic Vercel deployments are disabled in `vercel.json`. When the team has a plan appropriate for the intended use, set the Worker's `UI_ORIGIN` to the approved Vercel origin, review the rewrite destination and explicitly enable deployments. Updating the Worker backend requires deploying the server bundle to Cloudflare separately. Keep access controls and backups under review before importing real personnel records.
