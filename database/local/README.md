# Peoples database on your own computer (Windows)

This sets up a real PostgreSQL database on your computer and fills it with Peoples' live data. You get every member, face scan, consultation, prescription and order, in proper tables you can query. The app itself keeps running on Base44; this is your own copy, refreshed whenever you like.

```
Peoples (Base44)  --  export-from-base44.js (in the browser)  -->  peoples-export.json
                                                              |
                                          setup.ps1 (this folder)
                                                              v
                                 PostgreSQL on your computer: database "peoples", 38 tables
                                                              |
                                                pgAdmin / queries.sql / the Peoples API
```

## Step 1: Install PostgreSQL (one time, about 10 minutes)
1. Go to **postgresql.org/download/windows** and click **Download the installer** (by EDB). Choose the newest version for **Windows x86-64**.
2. Run it and keep the defaults. Make sure these components are ticked: **PostgreSQL Server**, **pgAdmin 4** and **Command Line Tools**.
3. When it asks for a **password** for the `postgres` superuser, choose a strong one and **save it in your password manager**. You'll need it in step 4.
4. Keep port **5432**. When it finishes, untick **Stack Builder**; you don't need it.

## Step 2: Get these files
On **github.com/milescollierdev/peoples**, click **Code > Download ZIP** and unzip it, for example into `Documents\peoples`. The files you need are in `database\` and `database\local\`.

## Step 3: Export the data from Peoples
Ask Claude to "refresh the database export". Claude opens Peoples in your Chrome (signed in as you, an admin) and runs `export-from-base44.js` there, which saves `peoples-export.json` to your **Downloads** folder. (There is no export button inside the app; an admin page for it was planned but never built.)

The file contains members' health information. Keep it private, don't email it, and delete it after loading.

## Step 4: Build and load the database
In the unzipped folder, open `database\local\`, right-click **setup.ps1** and choose **Run with PowerShell**. Enter your PostgreSQL password when asked. It:
- creates the `peoples` database and all 38 tables (first run only);
- loads `Downloads\peoples-export.json`, replacing anything loaded before;
- prints how many rows went into each table.

If Windows blocks the script, open PowerShell in that folder and run:
```powershell
powershell -ExecutionPolicy Bypass -File setup.ps1
```
To load a file from somewhere else, add `-ExportFile "C:\path\peoples-export.json"`.

If any record breaks a rule (for example a quantity below 1), the load stops, tells you which table and record, and **changes nothing**. Your previous copy stays as it was.

## Step 5: Look at your data
Open **pgAdmin 4**, then **Servers > PostgreSQL** (enter your password) **> Databases > peoples > Schemas > peoples > Tables**.
- **See a table:** right-click it, then **View/Edit Data > All Rows**.
- **Ask questions:** right-click **peoples**, open the **Query Tool**, then open **`queries.sql`**. It has ready-made queries: members with their plan and latest score, consultations with referrals, prescriptions with medicines, deliveries, and POPIA access and consent reports. Highlight one and press **F5**.
- **See the diagram:** right-click **peoples > ERD For Database**, or open `database\erd\peoples-erd.svg`.

## Keeping it up to date
Repeat steps 3 and 4 whenever you want fresh data. Each load is a full, all-or-nothing refresh.

## Run the Peoples API against it (optional)
The API in `api\` works with this database as it is. Set `DATABASE_URL=postgres://postgres:<password>@localhost:5432/peoples` in `api\.env`, then follow `api\README.md`.

## Privacy (POPIA)
This copy holds real health information, so treat the computer like a clinic filing cabinet:
- Turn on BitLocker (Windows disk encryption) and lock the screen when you're away.
- Delete `peoples-export.json` once it's loaded.
- Don't copy the database or export to USB drives, email or cloud folders.
- When it's no longer needed, delete the database in pgAdmin (right-click **peoples > Delete**).
