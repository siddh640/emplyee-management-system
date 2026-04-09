# 👥 Employee Management System

A comprehensive **Node.js + Express + EJS** web-based employee management portal with advanced attendance tracking, CRUD operations, and progress monitoring.

## 📋 Project Overview

The **Employee Management System** is designed to help organizations efficiently manage employee information in a centralized digital system. It provides full employee lifecycle management with real-time attendance tracking, progress monitoring, and session management. The system intelligently falls back to in-memory sample data if MongoDB is unavailable, ensuring continuous operation.

### 🎯 Author
**Siddharth Singh**

---

## ✨ Key Features

### 📊 Core Employee Management
- ✅ **CRUD Operations** - Create, read, update, and delete employee records
- 🔍 **Comprehensive Employee Profiles** - Store detailed employee information
- 📋 **Employee List View** - Browse all employees with sorting capabilities
- 👤 **Individual Employee Details** - View complete employee information

### ⏰ Attendance & Time Tracking
- ✅ **Check-In/Check-Out System** - Track work start and end times
- 🕐 **Break Management** - Log and track employee breaks with duration
- 📅 **Attendance Logging** - Maintain detailed daily attendance records
- 📊 **Work Duration Calculation** - Automatic calculation of total working minutes
- 🔄 **Session Status Tracking** - Track current session status (Off Duty, Working, On Break, Checked Out)

### 📈 Progress Tracking
- 📊 **Progress Percentage** - Monitor employee progress (0-100%)
- 📝 **Progress Notes** - Add contextual notes about employee performance

### 🛡️ Data Resilience
- 🗂️ **MongoDB Integration** - Persistent data storage with Mongoose ODM
- 🔄 **Fallback System** - In-memory data structure with sample employees if DB is unavailable
- ⚡ **Uninterrupted Service** - App continues to function even without MongoDB connection

---

## 🏗️ Project Structure

```
employee-management-system/
├── app.js                          # Main Express application & API routes
├── models/
│   └── Employee.js                 # Mongoose Employee schema
├── public/
│   ├── script.js                   # Client-side JavaScript
│   ├── style.css                   # Global styles
│   └── css/
│       └── style.css               # Additional CSS styles
├── views/
│   ├── dashboard.ejs               # Dashboard/home page
│   ├── employeeList.ejs            # List all employees
│   ├── viewEmployee.ejs            # View single employee details
│   ├── addEmployee.ejs             # Add new employee form
│   ├── editEmployee.ejs            # Edit employee form
│   ├── login.ejs                   # Login page
│   ├── roleSelection.ejs           # Role selection page
│   ├── fog.ejs                     # Fog effect page
│   └── partials/
│       ├── header.ejs              # Header component
│       └── footer.ejs              # Footer component
├── package.json                    # Project dependencies & metadata
├── package-lock.json               # Dependency lock file
└── README.md                       # This file
```

---

## 💾 Data Model

The **Employee** schema includes the following fields:

| Field | Type | Required | Details |
|-------|------|----------|---------|
| `firstName` | String | ✓ | First name (trimmed) |
| `lastName` | String | ✓ | Last name (trimmed) |
| `email` | String | ✓ | Email (unique, lowercase, trimmed) |
| `jobTitle` | String | ✓ | Job position/title |
| `department` | String | ✓ | Department name |
| `salary` | Number | ✓ | Annual salary (min: 0) |
| `dateOfJoining` | Date | ✓ | Joining date (default: now) |
| `progress` | Number | ✗ | Progress percentage (0-100, default: 0) |
| `progressNotes` | String | ✗ | Notes about employee progress |
| `currentSession` | Object | ✗ | Current attendance session |
| `attendanceLog` | Array | ✗ | Historical attendance records |
| `timeIn` | Date | ✗ | Current day check-in time |
| `timeOut` | Date | ✗ | Current day check-out time |

### Session Object Structure
```javascript
{
  status: 'Off Duty' | 'Working' | 'On Break' | 'Checked Out',
  checkIn: Date,
  checkOut: Date,
  breakStart: Date | null,
  breaks: [
    {
      start: Date,
      end: Date,
      minutes: Number
    }
  ],
  totalBreakMinutes: Number
}
```

---

## ⚙️ Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| **Runtime** | Node.js | Latest |
| **Framework** | Express.js | ^5.2.1 |
| **Database** | MongoDB | via Mongoose ^9.3.0 |
| **ODM** | Mongoose | ^9.3.0 |
| **Template Engine** | EJS | ^5.0.1 |
| **Middleware** | body-parser | ^2.2.2 |
| **Dev Tool** | Nodemon | ^3.1.14 |

---

## 🚀 Installation & Setup

### Prerequisites
- **Node.js** (v14+) and npm installed
- **MongoDB** (optional - app works without it using fallback data)

### Step-by-Step Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/siddh640/employee-management-system.git
   cd employee-management-system
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start MongoDB** (Optional but recommended)
   ```bash
   mongod --dbpath <your-dbpath>
   ```

4. **Start the application**
   - **Production mode:**
     ```bash
     npm start
     ```
   - **Development mode** (with auto-reload):
     ```bash
     npm run dev
     ```

5. **Access the application**
   - Open your browser and navigate to: **http://localhost:3000**

---

## 📌 API Routes

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/` | Redirect to employee list |
| `GET` | `/employees` | List all employees (sorted by joining date) |
| `GET` | `/employees/add` | Show add employee form |
| `POST` | `/employees/add` | Create new employee |
| `GET` | `/employees/:id` | View employee details |
| `GET` | `/employees/edit/:id` | Show edit employee form |
| `POST` | `/employees/edit/:id` | Update employee record |
| `POST` | `/employees/delete/:id` | Delete employee record |
| `POST` | `/employees/:id/attendance/start` | Start attendance (check-in) |
| `POST` | `/employees/:id/attendance/break/start` | Begin break |
| `POST` | `/employees/:id/attendance/break/end` | End break |
| `POST` | `/employees/:id/attendance/checkout` | Check out (end work) |

---

## 💡 How It Works

### Database Connection
The application attempts to connect to MongoDB at `mongodb://127.0.0.1:27017/employee-management`. 

- ✅ **If successful** → Uses persistent MongoDB storage
- ⚠️ **If failed** → Logs a warning and switches to in-memory fallback mode

### Sample Data (Fallback)
If MongoDB is unavailable, the app loads with two sample employees:
1. **John Doe** - Software Engineer in Engineering department
2. **Jane Smith** - HR Manager in Human Resources department

### Attendance Flow
1. Employee checks in → `currentSession` created with `checkIn` timestamp
2. Employee can take breaks → `breakStart` timestamp + break logs tracked
3. Employee checks out → `checkOut` timestamp recorded, session logged to `attendanceLog`

### Data Validation
- ✅ Email addresses must be unique (MongoDB constraint)
- ✅ Required fields enforced at schema level
- ✅ Salary must be ≥ 0
- ✅ Progress must be between 0-100
- ✅ Dates automatically parsed and validated

---

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| **Page renders empty/no employees shown** | Ensure MongoDB is running or check terminal for errors; fallback data will load if DB unavailable |
| **Forms not submitting** | Verify form field `name` attributes match schema field names |
| **"Cannot POST /employees/add" error** | Check if `bodyParser` middleware is configured correctly in app.js |
| **Styling looks broken** | Ensure `public/css/style.css` exists and paths in EJS templates are correct |
| **Port 3000 already in use** | Change PORT in app.js or set `PORT=3001 npm start` |
| **MongoDB connection timeout** | Ensure MongoDB service is running or wait for fallback mode |

---

## 📝 Future Enhancements

- 🔐 **User Authentication** - Login/logout with role-based access control
- 🔍 **Advanced Search & Filter** - Search employees by name, department, job title
- 📄 **Pagination** - Limit employee list display per page
- 📊 **Reports & Analytics** - Generate attendance and performance reports
- 💬 **Flash Messages** - Real-time feedback for form submissions
- 📱 **REST API** - JSON endpoints for mobile/SPA clients
- 🧪 **Unit Tests** - Jest/Mocha test suite
- 📧 **Email Notifications** - Send alerts for attendance/performance
- 🎨 **UI/UX Improvements** - Modern dashboard with charts

---

## 📄 License

This project is licensed under the **ISC License**.

---

## 👤 Support & Contributions

For issues, suggestions, or contributions, please visit the [GitHub Repository](https://github.com/siddh640/employee-management-system).

---

**Last Updated:** April 2026 | Built with ❤️ by Siddharth Singh
