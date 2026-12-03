# Requirements Document

## 1. Application Overview

**Application Name**: Snack Bar & Car Wash POS System

**Description**: An integrated web-based Point of Sale (POS), operational, and financial management system tailored for combined snack bar and car wash businesses. The system features strict Role-Based Access Control (RBAC), route guarding, unified POS checkout, customizable visual themes and color palettes, table and command management, car wash queuing, financial tracking, company logo customization, and bidirectional appointment synchronization with Google Calendar via Edge Functions.

## 2. Users and Core Scenarios

### 2.1 User Roles
- **Administrator (`admin`)**: Full access to all business modules, user management, system and company settings (including logo uploads and calendar integration), thermal printer settings, and consolidated reporting.
- **Car Wash Operator (`lavajato`)**: Dedicated access to Car Wash operations (Vehicle Queue, Services, Appointments with Google Calendar sync, and Fleet/Partner Management).
- **Snack Bar Operator (`lanchonete`)**: Dedicated access to Snack Bar operations (Tables & Reservations with Google Calendar sync, Mobile Orders, Kitchen Display System - KDS, Delivery, and Product Catalog).
- **Cashier (`caixa`)**: Dedicated access to the Unified POS terminal, cash register opening/closing, cash drop/inflow operations, and billing.
- **Financial Operator (`financeiro`)**: Dedicated access to Accounts Payable, Accounts Receivable, Cash Flow, Store Credit (Crediario), and Financial Reports.

### 2.2 Core Scenarios
- An administrator configures the company branding by uploading a logo in Settings, which immediately appears on the login screen and global header.
- Operators schedule table reservations or car wash appointments and synchronize them directly to Google Calendar, with visual indicators of sync status and options to update or unlink events.
- Users access the integrated Calendar agenda tab to view upcoming scheduled events across defined date windows and time zones.
- If Google Calendar is not yet authorized, the application presents a clear connection prompt without disrupting normal application workflows.
- Authenticated users navigate strictly within their role-permitted modules, with saved visual theme preferences (Dark/Light mode and accent color) loaded seamlessly.

## 3. Page Structure and Key Features

### 3.1 Page Structure

```
├── Authentication
│   └── Login (With Company Logo display / fallback)
├── Global Header
│   ├── Company Logo Display (With fallback icon)
│   └── User Profile & Quick Theme Selector
├── Dashboard (Role-conditional view)
├── Unified POS
│   ├── Sales & Checkout Terminal
│   ├── Cash Register Shift Open/Close
│   └── Inflow & Outflow (Sangria / Suprimento)
├── Snack Bar Module
│   ├── Tables & Table Reservations (with Google Calendar Sync)
│   ├── Mobile Orders
│   ├── Kitchen Display System (KDS)
│   ├── Delivery Management
│   └── Product Catalog
├── Car Wash Module
│   ├── Vehicle Queue
│   ├── Service Catalog
│   ├── Car Wash Appointments (with Google Calendar Sync)
│   └── Fleet & Partner Agreements
├── Integrated Calendar (Agenda View)
│   ├── Upcoming Events List & Date Filter
│   └── Calendar Connection Status
├── Store Credit Module
│   ├── Term Sales
│   └── Installment Settlements
├── Financial Module
│   ├── Accounts Payable
│   ├── Accounts Receivable
│   └── Cash Flow
├── Reports Center
│   ├── Sales Reports
│   ├── Cash Register Reports
│   ├── Void & Cancellation Reports
│   ├── Car Wash Reports
│   ├── Credit Reports
│   └── Financial & Income Statement Reports
└── System Settings
    ├── Company Configuration (Logo Upload, Replacement, and Removal)
    ├── Google Calendar Integration Configuration
    ├── User & Role Management (RBAC)
    ├── Themes & Appearance Customization
    └── Thermal Printer Settings
```

### 3.2 Feature Descriptions

#### 3.2.1 Authentication & Global Header
- **Login Page**: User authentication with credentials. Displays the uploaded company logo or falls back to the default system icon.
- **Global Header**: Renders the dynamic company logo, role indicator, and quick-toggle menu for light/dark mode and preset color palettes.

#### 3.2.2 Company Configuration (Logo Upload)
- **Upload Interface**: Dedicated section in Settings > Company tab to upload company logo image files.
- **Image Constraints & Processing**: Accepts JPEG, PNG, WEBP, GIF, and AVIF formats with a 1 MB file size limit; performs client-side compression to WEBP format (1080p max resolution at 0.8 quality factor) when necessary.
- **Feedback & Management**: Displays real-time upload progress bar, success/error notifications, preview, and options to update or remove existing logo.
- **Persistence**: Persists the resulting image URL in company configuration storage.

#### 3.2.3 Google Calendar Integration & Integrated Agenda
- **Connection Management**: Connects with the owner's Google account via backend Edge Function routing; handles disconnected or unconfigured states gracefully with explanatory setup instructions.
- **Agenda View**: Displays synchronized upcoming Google Calendar events with date range filtering, time zone display, and calendar selection.
- **Event Creation from Operations**:
  - Create Google Calendar events from Table Reservations (Title, Description, Location, Start/End Time, Time Zone).
  - Create Google Calendar events from Car Wash Appointments (Title, Description, Location, Start/End Time, Time Zone).
- **Event Updates & Unlinking**: Automatically pushes edits or cancellations to the associated Google Calendar event and allows manual unlinking.
- **Visual Sync Badges**: Displays explicit status tags indicating whether a reservation or appointment is synced, pending, or unlinked.
- **Secure Architecture**: All Google Calendar API communications are handled exclusively through server-side Edge Functions.

#### 3.2.4 Unified POS
- Cash register shift opening with initial cash float.
- Cash additions (suprimento) and cash removals (sangria) with mandatory reason entry.
- Unified checkout for snack items, car wash services, and store credit collections.
- Shift closure with receipt printing.

#### 3.2.5 Snack Bar Operations
- Table status tracking, reservation scheduling with calendar sync, mobile command entry, KDS queue management, and delivery order tracking.

#### 3.2.6 Car Wash Operations
- Live vehicle queue, service type pricing, customer vehicle appointment scheduling with calendar sync, and corporate fleet billing management.

#### 3.2.7 Financial & Reporting Modules
- Payables, receivables, and cash flow balance tracking.
- Filterable reporting for sales, cancellations, cash register sessions, and financial statements with export to PDF and Excel.

#### 3.2.8 Visual Theme Settings & RBAC
- Light and dark theme toggle and selection of preset accent color palettes with instant preview.
- User account management enforcing strict single-role assignment (`admin`, `lavajato`, `lanchonete`, `caixa`, `financeiro`).

## 4. Business Rules and Core Logic

1. **Calendar Synchronization Flow**: Every table reservation and car wash appointment record stores the external Google Calendar Event ID when synced. Updates to dates or descriptions invoke Edge Function sync routines; deleting or unlinking removes the linkage without breaking local records.
2. **Google API Security**: Browser clients must never make direct calls with Google API credentials; all requests pass through backend Edge Functions.
3. **Logo Fallback Rule**: If no custom logo URL is present in the company configuration, the UI displays the standard application default brand icon in the header and login screen.
4. **Role Route Enforcement**: Route protection intercepts unauthorized URL navigation attempts, displaying an access denied notice and redirecting the user to their permitted home module.
5. **Theme Persistence**: User appearance preferences (light/dark mode and chosen palette) are saved to persistent storage and applied immediately across all components without page refresh.
6. **Cancellation Authorization**: Canceling confirmed orders, table tabs, or closed transactions requires administrator credentials and a mandatory justification log.

## 5. Exceptions and Edge Cases

| Scenario | Handling |
|---|---|
| Google Calendar integration is not authorized or token is expired | System displays an informative \"Connection Required\" banner with instructions in the Agenda and scheduling modals without breaking the UI |
| Google Calendar sync fails during reservation creation | The local reservation is saved successfully with a \"Sync Failed / Pending\" badge and a manual retry button is provided |
| Uploaded logo file exceeds 1 MB or is in an unsupported format | Upload is rejected immediately with a descriptive validation error message |
| User deletes the custom company logo in Settings | System removes the stored URL and instantly reverts the header and login screens to the default brand icon |
| Unauthorized user attempts direct URL navigation to another department | System intercepts the request, blocks page rendering, and redirects to the user's default dashboard |

## 6. Acceptance Criteria

1. The administrator can upload, preview, replace, and delete a company logo (JPEG, PNG, WEBP, GIF, AVIF up to 1 MB), and the active logo renders on both the login screen and global header with default icon fallback.
2. Users can create, update, and unlink Google Calendar events directly from table reservations and car wash appointments via backend Edge Functions.
3. The integrated Agenda view displays upcoming Google Calendar events filtered by date range and selected calendar.
4. When Google Calendar is disconnected, the system displays clear instructional connection states without throwing unhandled UI errors.
5. Table reservations and car wash appointment tables display visual sync status badges indicating calendar integration state.
6. Role-based access control enforces strict module isolation and URL route protection across all system profiles.
7. Light/Dark theme switching and preset color palette selection apply instantly across the entire interface without page reload and persist across sessions.

## 7. Out of Scope for Current Version

- Custom free-form hex color picker for interface styling (restricted to pre-configured palettes).
- Direct fiscal invoice generation with governmental tax authorities (NFC-e / NF-e).
- Automatic license plate recognition (ALPR) via live cameras.
- Customer-facing public self-service booking portal.