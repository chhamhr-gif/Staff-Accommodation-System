# Staff Accommodation System

កម្មវិធីគ្រប់គ្រងបន្ទប់ស្នាក់នៅបុគ្គលិកឋានសួគ៌គីរីរម្យ

A Khmer and English web app for staff housing. The phone layout has a bottom navigation bar. Desktop uses a sidebar. The language can be changed before or after sign-in.

## ការចាប់ផ្ដើមប្រើប្រាស់

1. ចូលដោយប្រើឈ្មោះអ្នកប្រើ និងពាក្យសម្ងាត់បណ្ដោះអាសន្នដែល HR ផ្តល់ជូន។ បង្កើតពាក្យសម្ងាត់ថ្មីយ៉ាងតិច ១២ តួអក្សរ រួចចូលម្តងទៀត។
2. ប្រធាន HR បន្ថែមភូមិ រួចបញ្ចូលលេខបន្ទប់ និងចំណុះក្នុង PHUM Dashboard។ បង្កើតគណនីក្នុង «គណនីបុគ្គលិក»។
3. HR អាចបញ្ចូលអ្នកស្នាក់នៅ ផ្លាស់បន្ទប់ និងបញ្ចប់ការស្នាក់នៅដោយផ្ទាល់ក្នុង PHUM Dashboard។ ចំពោះសំណើរបស់បុគ្គលិក HR ពិនិត្យសំណើ រួចប្រធាន HR ជ្រើសរើសបន្ទប់ និងអនុម័ត។
4. ក្នុង «គ្រប់គ្រងសោ» កត់ត្រាការប្រគល់សោ និងសងសោ។ ត្រូវដោះស្រាយសោដែលនៅសល់ មុននឹងផ្លាស់បន្ទប់ ឬចាកចេញ។
5. សម្រាប់ការជួសជុល បុគ្គលិកបញ្ចូលរូបមុនជួសជុល។ ជាងដែលបានចាត់តាំងបញ្ចូលកំណត់ហេតុ និងរូបក្រោយជួសជុល។ អ្នកស្នើសុំអាចបិទសំណើ ឬបើកសំណើឡើងវិញ។

## Access and operations

| Role | Access |
| --- | --- |
| HR Manager | Create, disable and reset accounts, manage rooms, approve inspected repairs, approve housing and assign item replacements, inspect recent activity and connect Google exports |
| HR Officer | Manage rooms, review or reject requests, manage keys and inventory, view residents and export reports |
| Staff | Request housing and view personal stays, keys, requests and room inventory. View availability in their own village. |
| Maintenance Manager | Assign and reassign approved repairs, set deadlines and view progress |
| Technician | Staff access plus assigned repair jobs and completion photos |

HR can submit a request for an employee. The review and approval are separate actions. For a repair the HR Officer must inspect first. Only then can the HR Manager approve and forward it to the maintenance lead. The assigned technician accepts and completes the job with a result and a new photo. Completion issues the alert immediately. Closing the ticket is optional. A manager can still review housing requests. Capacity includes additional family members. For requests, check-in, transfer and check-out happen on final approval. HR can also make a direct placement on a room card. A failed transfer leaves the original stay intact. The room categories are labels for HR to consider during placement.

New passwords are set at first sign-in. Temporary passwords expire after seven days. Sessions expire after eight hours, or fifteen minutes during initial password change. There is no public registration. Managers should retain a second authorized manager for recovery. A manager can reset another account, ending its sessions. Never put live credentials, Google export scripts, employee data or photos into Git.

## Villages and resident profiles

Rooms belong directly to a village. V01–V06 are seeded with the supplied Khmer and English names. The HR Manager can maintain the directory, including adding a village or disabling one with no active rooms. Room numbers are unique across the property. The original building column is retained only for database and existing Google Sheet compatibility.

Choose a resident type and position in **Staff accounts**. These are independent of account permissions. All resident types can live together in any village. During check-in, transfer or approval, HR may choose private occupancy for a Section or Department Head, the Head of Human Resources and Administration or a Resort General Manager. This requires an empty room and no additional family members. Reserved places are excluded from the free count until the stay ends. The dashboard counts actual residents separately from those places.

## PHUM Dashboard and residence history

HR Officers and HR Managers can select a village, add a room, search by room number, name or Employee ID and select **Add resident**. Choose one or more existing employees or register new employees with Khmer and English names. Registering a new employee here does not issue sign-in credentials. A manager may issue a temporary password later. Existing employees with only one name use the recorded name until a manager fills the second name in Staff accounts.

A married couple can be two employees or an employee with one non-staff spouse. Confirm the arrangement explicitly for a room with two occupants. New arrivals or departures clear the old arrangement. Historical data never infers marital status from a headcount. Transfer an employee and any accompanying family together. Return issued keys first. Each confirmed placement uses the same database checks as approved requests. The room changes, account creation, reason and audit records are committed together. Residence history includes prior stays and closed moves even after check-out.

## Position list and approval

After migration 004, apply `server/migrations/005-position-list.sql` once to an existing database. The previous values are retained in `previous_position`. Other becomes General Staff, and former section and department heads share one position. New databases already use the eight new titles from `server/schema.sql`.

On approval select the village first. The room list loads current vacancies for the whole party including the employee. A family count of zero means the employee alone. The summary shows projected occupancy after approval. The server checks the choice again before saving.

## Cleaning Activities

HR can schedule work by village, date, activity and attendance target. Record actual work separately, attach up to six compressed photos per save, and correct results without losing earlier reports. Filters use the planned month. XLSX and CSV exports include the selected activities, date and attendance variances, and evidence references. An app photo link requires an HR sign-in.

Google synchronization is optional. In **Data & photos**, choose the **Cleaning Activities** section. Generate a private script, paste it in a private Apps Script project in the intended Google account, and run **install** once to grant access. Set `CLEAN_FOLDER` to the private 03 - Cleaning Activities folder inside Staff Accommodation Doc to keep the spreadsheet and cleaning photos there. The script copies only cleaning activities and evidence on a 15-minute schedule, then sends the private links back to the app. A single run handles up to 25 new images. Editing the generated Sheet does not change the app. Use **Disconnect** in this section to revoke its separate key. Remove the trigger in Apps Script if no longer needed. Do not place sensitive photos or data in the preview.

Existing village-enabled databases require **server/migrations/003-residence-cleaning.sql** once before publishing this version. It adds name columns, room arrangement labels, cleaning activities, evidence and result history. Fresh databases use the full schema only.

## Import Data

Choose **នាំចូលទិន្នន័យ / Import Data** from the sidebar. On a phone, open **ម៉ឺនុយមេ / Main menu** first. **ចាកចេញពីគណនី / Sign Out** stays in the top right of the header on every screen.

Download the Excel template in the app. Keep the sheet names and headings, fill in the required fields from row 6 and leave unused sheets blank. Each CSV template is for one category and uses UTF-8. A file can contain up to 2,000 records and be up to 5 MB. Use plain values, preserve leading zeros as text and write dates as YYYY-MM-DD in Cambodia time.

- Managers can import rooms, staff, stays, key records and inventory. Officers can import rooms, keys and inventory.
- Link records using Room number, Employee ID and Stay ID. The Excel download uses the active village list in the current language. Download the updated template before entering data. You can refer to existing IDs or new IDs from a different sheet in the same workbook.
- The file is read in the browser. Only the field values and row numbers go to the signed-in API for validation. Select **Confirm import** to save all new records together. Correct any errors in the source file and retry. Existing records stay unchanged.
- Imported employees have the Staff role. Use **Staff accounts → Reset password** to issue individual temporary credentials. Never put passwords in an import file.
- The sample file contains five linked test records. Use a separate test database when confirming the sample.

For a fresh database, use `server/schema.sql`. Apply `server/migrations/001-historical-imports.sql` once to a pre-import database before enabling the feature. It scopes stay and key triggers to active records so that closed history can be imported. Before applying `server/migrations/002-villages.sql` to an older database, check that existing village labels match the registered names or IDs, and resolve any duplicate room numbers across villages. The second migration is applied once. Existing accounts start with Other until HR sets their type and position. The current Google export retains its existing sheet names and headers. New reports are available in the app. Use `PREVIEW=1 npm run build` with a dedicated database and separate secret for isolated reviews. Leave the operational Google destination IDs unset on that worker. The optional cleaning-only connection creates its own destinations after authorization.

## Data and photos

Cloudflare D1 holds the operational data and compressed JPEG photos. The browser resizes each submitted image to at most 1,400 pixels on its longer edge before upload. Private request photos require a session with the appropriate role or a valid export token. Only use the designated private Google account and folder.

For the full operational export, open **Data & photos** in the app using an HR Manager account. Use the **Google Sheets** and **Google Drive** links to confirm the destinations before connecting.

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
## Resident photos and household contacts

For a database that has migrations 001 through 003, apply `server/migrations/004-resident-privacy.sql` once. New databases use `server/schema.sql`. The private tables keep phone numbers and portraits out of the general account profile and report export. Only the HR Manager and HR Officer roles can use the resident directory and authenticated image endpoints. Check-in supports a non-employee spouse and additional relatives. For old stays, fill missing household information through the room in PHUM Dashboard. A transfer carries the household to the new stay. HR check-out releases the space while preserving stay history and archived photos.

The Employees template adds Contact Number, Emergency Contact Number and Photo File. Keep phone fields as text. After importing the staff, select multiple images or a ZIP in Import Data. Match each employee by ID or the Photo File column. Review matches and use the room editor for replacements. The browser converts supported photos to square JPEGs before transmission. Camera access needs a secure browser context and user permission.

### Private Google copy

Configure `DOC_FOLDER`, `EMPLOYEE_FOLDER`, `FAMILY_FOLDER`, `ARCHIVE_FOLDER` and `PROFILE_SHEET` in the Worker environment. The three child folders and the spreadsheet must be directly in Staff Accommodation Doc. Use an owner-only Google account and the prepared Resident Profiles and Archived Photos tabs. Do not manually edit generated rows or share this copy. The Google connection is separate from the cleaning and general exports.

In Data & photos, choose Generate resident script as HR Manager. Copy the script only into a private Google Apps Script project owned by the same account. Save and run `install`, then authorize. Each scheduled run refreshes the rows and processes up to 25 images, so large batches may take multiple runs. The script contains a credential. Keep it out of source control. Disconnect in the app to revoke it and remove its clock trigger in Apps Script. Existing Google copies remain in the owner account.

## Approvals preview

Run `npm run preview` with Node 24 to generate `review/Staff_Accommodation_Preview.html`. Open it in a current Chrome or Edge browser. Use fictional details and sample photos only. This self-contained file loads an isolated SQLite database in the browser. It keeps local changes in IndexedDB when available. Each build has its own test data. The account picker and prefilled password exist in this trial only. Network connections are disabled. Real sign-in and real messaging remain separate.

- Start as staff in SS18, or use newstaff to request housing.
- Switch to officer, manager, lead and tech in order to process MR-0027. The assigned technician must accept before completion. Supply a result and an after photo. A staff member or HR Manager can reopen a case for another inspection cycle.
- Check Telegram Alert as HR. View a message snapshot, download its PNG or prepare a reminder. Reports provides three CSV exports. Direct request links always require authorization.

## Upgrading an existing installation after review

1. Take a D1 recovery point. Rehearse on a copy at migrations 001 through 005. Apply only `server/migrations/006-approvals.sql` to upgrade. Keep PEPPER, current bindings, sessions, accounts, photos and Google configuration intact. Never run the seed or full schema against an existing installation. No old alert is replayed.
2. Deploy the matching frontend and Cloudflare Worker with the generated `resvg.wasm` included as a compiled WebAssembly module next to `worker.mjs`. Keep external alerts disabled until tested. Compare counts, active stays, photo access and room capacity. To roll back, stop new submissions, disable dispatch, retain all tables and reconcile any cases in new states before switching back. Retain the recovery point.
3. HR Managers can create a Maintenance Manager account or explicitly promote an available technician. Existing technicians retain their roles. For a legacy repair with no verified officer review, return it for correction and send it through inspection. Existing working jobs can be finished by their assigned technician.
4. Configure TELEGRAM_BOT_TOKEN as a Worker secret, TELEGRAM_GROUP_ID for one private group, TELEGRAM_LABEL for its display name and PUBLIC_BASE for the HTTPS application origin. Keep secrets out of source code and the browser. Enable TELEGRAM_ENABLED=1 only after a controlled test. A scheduled Worker trigger every few minutes handles deferred jobs. Known failures retry up to three automatic attempts. Verify uncertain outcomes in the group first to avoid sending twice. Only new alert jobs are eligible. Manual reminders require an internal reason.
5. In Data & photos open the repairs add-on. Append the code to the private housing Apps Script with BOOK, pull and syncHousing. Run installRepairSync once. It runs an initial copy and adds a 15-minute trigger. The add-on protects unrecognized tabs and uses stable IDs to update its own three tabs. Photos is read for Drive links. Missing links resolve on a later pass after the regular photo sync. Keep the general export key private and replace any exposed key before enabling the add-on.
