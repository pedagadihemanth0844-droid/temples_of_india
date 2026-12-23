# Temples of India

Requires Node.js 18 or newer.

PowerShell:

    npm install
    $env:ADMIN_PASSWORD="choose-a-strong-password"
    npm start

macOS or Linux: `npm install`, then `ADMIN_PASSWORD="choose-a-strong-password" npm start`

- Website: http://localhost:3000
- Admin: http://localhost:3000/admin.html

Data is saved in `data/temples.json`, photos in `public/images/`.
When hosting online, use HTTPS and a host with persistent disk storage.
