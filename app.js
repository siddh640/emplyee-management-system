const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const path = require('path');
const Employee = require('./models/Employee');

const app = express();
const PORT = process.env.PORT || 3000;

let dbConnected = false;
const fallbackEmployees = [
  {
    _id: '1',
    firstName: 'John',
    lastName: 'Doe',
    email: 'john.doe@example.com',
    jobTitle: 'Software Engineer',
    department: 'Engineering',
    salary: 70000,
    dateOfJoining: new Date('2024-01-10'),
    progress: 72,
    progressNotes: 'On track with onboarding and sprint tasks.',
    role: 'admin',
    currentSession: {
      status: 'Checked Out',
      checkIn: new Date('2025-04-02T09:05:00'),
      checkOut: new Date('2025-04-02T17:30:00'),
      breakStart: null,
      breaks: [
        {
          start: new Date('2025-04-02T12:15:00'),
          end: new Date('2025-04-02T12:45:00'),
          minutes: 30
        }
      ],
      totalBreakMinutes: 30
    },
    attendanceLog: [
      {
        date: new Date('2025-04-02'),
        checkIn: new Date('2025-04-02T09:05:00'),
        checkOut: new Date('2025-04-02T17:30:00'),
        totalWorkMinutes: 465,
        totalBreakMinutes: 30,
        breaks: [
          {
            start: new Date('2025-04-02T12:15:00'),
            end: new Date('2025-04-02T12:45:00'),
            minutes: 30
          }
        ]
      }
    ],
    timeIn: new Date('2025-04-02T09:05:00'),
    timeOut: new Date('2025-04-02T17:30:00')
  },
  {
    _id: '2',
    firstName: 'Jane',
    lastName: 'Smith',
    email: 'jane.smith@example.com',
    jobTitle: 'HR Manager',
    department: 'Human Resources',
    salary: 65000,
    dateOfJoining: new Date('2024-04-05'),
    progress: 58,
    progressNotes: 'Improving employee engagement metrics.',
    role: 'employee',
    currentSession: {
      status: 'Working',
      checkIn: new Date('2025-04-02T09:30:00'),
      checkOut: null,
      breakStart: null,
      breaks: [],
      totalBreakMinutes: 0
    },
    attendanceLog: [
      {
        date: new Date('2025-04-01'),
        checkIn: new Date('2025-04-01T09:25:00'),
        checkOut: new Date('2025-04-01T16:45:00'),
        totalWorkMinutes: 420,
        totalBreakMinutes: 20,
        breaks: [
          {
            start: new Date('2025-04-01T12:00:00'),
            end: new Date('2025-04-01T12:20:00'),
            minutes: 20
          }
        ]
      }
    ],
    timeIn: new Date('2025-04-02T09:30:00'),
    timeOut: null
  }
];
let idCounter = fallbackEmployees.length + 1;

function getEmployees() {
  if (dbConnected) return Employee.find().sort({ dateOfJoining: -1 });
  return Promise.resolve([...fallbackEmployees].sort((a, b) => new Date(b.dateOfJoining) - new Date(a.dateOfJoining)));
}

function parseDateOrNull(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const defaultSession = {
  status: 'Off Duty',
  checkIn: null,
  checkOut: null,
  breakStart: null,
  breaks: [],
  totalBreakMinutes: 0
};

function getEffectiveSession(employee) {
  return employee.currentSession && typeof employee.currentSession === 'object'
    ? {
      status: employee.currentSession.status || 'Off Duty',
      checkIn: employee.currentSession.checkIn ? new Date(employee.currentSession.checkIn) : null,
      checkOut: employee.currentSession.checkOut ? new Date(employee.currentSession.checkOut) : null,
      breakStart: employee.currentSession.breakStart ? new Date(employee.currentSession.breakStart) : null,
      breaks: Array.isArray(employee.currentSession.breaks) ? employee.currentSession.breaks.map((br) => ({
        start: br.start ? new Date(br.start) : null,
        end: br.end ? new Date(br.end) : null,
        minutes: Number(br.minutes) || 0
      })) : [],
      totalBreakMinutes: Number(employee.currentSession.totalBreakMinutes) || 0
    }
    : { ...defaultSession };
}

function addSessionLog(employee, newSession) {
  const existing = Array.isArray(employee.attendanceLog) ? employee.attendanceLog.slice() : [];
  existing.push(newSession);
  return existing;
}

function startAttendance(employee) {
  const session = {
    status: 'Working',
    checkIn: new Date(),
    checkOut: null,
    breakStart: null,
    breaks: [],
    totalBreakMinutes: 0
  };
  return updateEmployeeById(employee._id, {
    currentSession: session,
    timeIn: new Date().toISOString(),
    timeOut: null
  });
}

function beginBreak(employee) {
  const current = getEffectiveSession(employee);
  if (current.status !== 'Working') return null;
  const session = {
    ...current,
    status: 'On Break',
    breakStart: new Date()
  };
  return updateEmployeeById(employee._id, { currentSession: session });
}

function endBreak(employee) {
  const current = getEffectiveSession(employee);
  if (current.status !== 'On Break' || !current.breakStart) return null;
  const breakStart = new Date(current.breakStart);
  const breakEnd = new Date();
  const minutes = Math.max(0, Math.round((breakEnd - breakStart) / 60000));
  const breaks = [
    ...(Array.isArray(current.breaks) ? current.breaks : []),
    { start: breakStart, end: breakEnd, minutes }
  ];
  const session = {
    ...current,
    status: 'Working',
    breakStart: null,
    breaks,
    totalBreakMinutes: (current.totalBreakMinutes || 0) + minutes
  };
  return updateEmployeeById(employee._id, { currentSession: session });
}

function checkoutAttendance(employee) {
  const current = getEffectiveSession(employee);
  if (!current.checkIn) return null;
  let breaks = Array.isArray(current.breaks) ? current.breaks.slice() : [];
  let totalBreakMinutes = Number(current.totalBreakMinutes) || 0;
  if (current.status === 'On Break' && current.breakStart) {
    const breakStart = new Date(current.breakStart);
    const breakEnd = new Date();
    const minutes = Math.max(0, Math.round((breakEnd - breakStart) / 60000));
    breaks.push({ start: breakStart, end: breakEnd, minutes });
    totalBreakMinutes += minutes;
  }
  const now = new Date();
  const totalWorkMinutes = Math.max(0, Math.round((now - new Date(current.checkIn)) / 60000) - totalBreakMinutes);
  const completedSession = {
    date: new Date(),
    checkIn: current.checkIn,
    checkOut: now,
    totalWorkMinutes,
    totalBreakMinutes,
    breaks
  };
  const attendanceLog = addSessionLog(employee, completedSession);
  const session = {
    status: 'Checked Out',
    checkIn: current.checkIn,
    checkOut: now,
    breakStart: null,
    breaks,
    totalBreakMinutes
  };
  return updateEmployeeById(employee._id, {
    currentSession: session,
    attendanceLog,
    timeOut: now.toISOString(),
    timeIn: current.checkIn ? new Date(current.checkIn).toISOString() : null
  });
}

function createEmployee(data) {
  if (dbConnected) {
    const employee = new Employee(data);
    return employee.save();
  }

  const newEmployee = {
    _id: String(idCounter++),
    ...data,
    dateOfJoining: data.dateOfJoining ? new Date(data.dateOfJoining) : new Date(),
    progress: Number(data.progress) || 0,
    progressNotes: data.progressNotes || '',
    currentSession: data.currentSession || { ...defaultSession },
    attendanceLog: Array.isArray(data.attendanceLog) ? data.attendanceLog : [],
    timeIn: parseDateOrNull(data.timeIn),
    timeOut: parseDateOrNull(data.timeOut)
  };
  fallbackEmployees.push(newEmployee);
  return Promise.resolve(newEmployee);
}

function findEmployeeById(id) {
  if (dbConnected) return Employee.findById(id);
  return Promise.resolve(fallbackEmployees.find((e) => e._id === id));
}

function updateEmployeeById(id, data) {
  if (dbConnected) return Employee.findByIdAndUpdate(id, data, { new: true });
  const idx = fallbackEmployees.findIndex((e) => e._id === id);
  if (idx === -1) return Promise.resolve(null);
  const updated = { ...fallbackEmployees[idx], ...data };
  if (data.dateOfJoining) updated.dateOfJoining = new Date(data.dateOfJoining);
  if (typeof data.progress !== 'undefined') updated.progress = Number(data.progress) || 0;
  if (typeof data.progressNotes !== 'undefined') updated.progressNotes = data.progressNotes || '';
  if (typeof data.timeIn !== 'undefined') updated.timeIn = parseDateOrNull(data.timeIn);
  if (typeof data.timeOut !== 'undefined') updated.timeOut = parseDateOrNull(data.timeOut);
  fallbackEmployees[idx] = updated;
  return Promise.resolve(updated);
}

function deleteEmployeeById(id) {
  if (dbConnected) return Employee.findByIdAndDelete(id);
  const idx = fallbackEmployees.findIndex((e) => e._id === id);
  if (idx === -1) return Promise.resolve(null);
  const deleted = fallbackEmployees.splice(idx, 1)[0];
  return Promise.resolve(deleted);
}

// Connect to MongoDB
mongoose.connect('mongodb://127.0.0.1:27017/employee-management')
  .then(() => {
    dbConnected = true;
    console.log('Connected to MongoDB successfully!');
  })
  .catch((err) => {
    console.error('Error connecting to MongoDB:', err.message);
    console.warn('Using in-memory fallback data store. You can still use the app without MongoDB.');
  });

// Set View Engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// --- Routes ---
app.get('/', (req, res) => {
  res.render('fog');
});

app.get('/login', (req, res) => {
  res.render('login', { error: null, username: '', organization: '' });
});

app.post('/login', (req, res) => {
  const { username, password, organization } = req.body;
  if (!username || !password || !organization) {
    return res.status(400).render('login', {
      error: 'Please fill in all login fields.',
      username: username || '',
      organization: organization || ''
    });
  }

  // Simple login gate for demo, no user store.
  return res.redirect(`/select-role?user=${encodeURIComponent(username)}&org=${encodeURIComponent(organization)}`);
});

app.get('/select-role', (req, res) => {
  const user = req.query.user || '';
  const org = req.query.org || '';
  if (!user || !org) {
    return res.redirect('/');
  }
  res.render('roleSelection', { user, org });
});

app.get('/employees', async (req, res) => {
  try {
    console.log('/employees route called');
    const employees = await getEmployees();
    console.log('employees count:', Array.isArray(employees) ? employees.length : typeof employees);
    const user = req.query.user || '';
    const org = req.query.org || '';
    const role = req.query.role || '';

    // Calculate organization stats for admin
    let stats = null;
    if (role === 'admin' && employees.length > 0) {
      const departments = [...new Set(employees.map(emp => emp.department))];
      const totalSalary = employees.reduce((sum, emp) => sum + (emp.salary || 0), 0);
      const avgSalary = employees.length > 0 ? Math.round(totalSalary / employees.length) : 0;

      // Recent hires (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const recentHires = employees.filter(emp => new Date(emp.dateOfJoining) >= thirtyDaysAgo).length;

      // Department breakdown
      const deptStats = departments.map(dept => ({
        name: dept,
        count: employees.filter(emp => emp.department === dept).length
      }));
      const activeCount = employees.filter(emp => emp.currentSession && emp.currentSession.status === 'Working').length;
      const onBreakCount = employees.filter(emp => emp.currentSession && emp.currentSession.status === 'On Break').length;
      const avgProgress = employees.length > 0
        ? Math.round(employees.reduce((sum, emp) => sum + (emp.progress || 0), 0) / employees.length)
        : 0;
      const progressLevels = [
        { label: 'Excellent', count: employees.filter(emp => (emp.progress || 0) >= 80).length, color: 'success' },
        { label: 'Good', count: employees.filter(emp => (emp.progress || 0) >= 60 && (emp.progress || 0) < 80).length, color: 'info' },
        { label: 'Developing', count: employees.filter(emp => (emp.progress || 0) >= 40 && (emp.progress || 0) < 60).length, color: 'warning' },
        { label: 'Needs Focus', count: employees.filter(emp => (emp.progress || 0) < 40).length, color: 'danger' }
      ];

      stats = {
        totalEmployees: employees.length,
        totalDepartments: departments.length,
        avgSalary: avgSalary,
        recentHires: recentHires,
        avgProgress: avgProgress,
        activeCount: activeCount,
        onBreakCount: onBreakCount,
        progressLevels: progressLevels,
        deptStats: deptStats
      };
    }

    res.render('employeeList', { employees, user, org, role, stats }, (err, html) => {
      if (err) {
        console.error('Render error /employees:', err);
        return res.status(500).send('Server Error');
      }
      res.send(html);
    });
  } catch (err) {
    console.error('Route error /employees:', err);
    res.status(500).send('Server Error');
  }
});

app.get('/employees/add', (req, res) => {
  const role = req.query.role || '';
  res.render('addEmployee', { role });
});

app.post('/employees/add', async (req, res) => {
  try {
    const { firstName, lastName, email, jobTitle, department, salary, dateOfJoining, progress, progressNotes, timeIn, timeOut } = req.body;
    await createEmployee({
      firstName,
      lastName,
      email,
      jobTitle,
      department,
      salary: Number(salary) || 0,
      dateOfJoining: dateOfJoining || new Date(),
      progress,
      progressNotes,
      timeIn,
      timeOut
    });
    const role = req.query.role || '';
    res.redirect(`/employees?role=${role}`);
  } catch (err) {
    console.error(err);
    res.status(400).send('Error adding employee: ' + err.message);
  }
});

app.get('/employees/:id', async (req, res) => {
  try {
    const employee = await findEmployeeById(req.params.id);
    if (!employee) return res.status(404).send('Employee not found');
    const role = req.query.role || '';
    res.render('viewEmployee', { employee, role });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.post('/employees/:id/check-in', async (req, res) => {
  try {
    const employee = await findEmployeeById(req.params.id);
    if (!employee) return res.status(404).send('Employee not found');
    await startAttendance(employee);
    const role = req.query.role || '';
    res.redirect(`/employees/${req.params.id}?role=${role}`);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.post('/employees/:id/start-break', async (req, res) => {
  try {
    const employee = await findEmployeeById(req.params.id);
    if (!employee) return res.status(404).send('Employee not found');
    await beginBreak(employee);
    const role = req.query.role || '';
    res.redirect(`/employees/${req.params.id}?role=${role}`);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.post('/employees/:id/end-break', async (req, res) => {
  try {
    const employee = await findEmployeeById(req.params.id);
    if (!employee) return res.status(404).send('Employee not found');
    await endBreak(employee);
    const role = req.query.role || '';
    res.redirect(`/employees/${req.params.id}?role=${role}`);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.post('/employees/:id/check-out', async (req, res) => {
  try {
    const employee = await findEmployeeById(req.params.id);
    if (!employee) return res.status(404).send('Employee not found');
    await checkoutAttendance(employee);
    const role = req.query.role || '';
    res.redirect(`/employees/${req.params.id}?role=${role}`);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.post('/employees/:id/time-in', async (req, res) => {
  try {
    const employee = await findEmployeeById(req.params.id);
    if (!employee) return res.status(404).send('Employee not found');
    await startAttendance(employee);
    const role = req.query.role || '';
    res.redirect(`/employees/${req.params.id}?role=${role}`);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.post('/employees/:id/time-out', async (req, res) => {
  try {
    const employee = await findEmployeeById(req.params.id);
    if (!employee) return res.status(404).send('Employee not found');
    await checkoutAttendance(employee);
    const role = req.query.role || '';
    res.redirect(`/employees/${req.params.id}?role=${role}`);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.post('/employees/:id/progress', async (req, res) => {
  try {
    const employee = await findEmployeeById(req.params.id);
    if (!employee) return res.status(404).send('Employee not found');
    const { progress, progressNotes } = req.body;
    await updateEmployeeById(req.params.id, {
      progress: Number(progress) || 0,
      progressNotes: progressNotes || ''
    });
    const role = req.query.role || '';
    res.redirect(`/employees/${req.params.id}?role=${role}`);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.get('/employees/edit/:id', async (req, res) => {
  try {
    const employee = await findEmployeeById(req.params.id);
    if (!employee) return res.status(404).send('Employee not found');
    const role = req.query.role || '';
    res.render('editEmployee', { employee, role });
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

app.post('/employees/edit/:id', async (req, res) => {
  try {
    const { firstName, lastName, email, jobTitle, department, salary, dateOfJoining, progress, progressNotes, timeIn, timeOut } = req.body;
    const updated = await updateEmployeeById(req.params.id, {
      firstName,
      lastName,
      email,
      jobTitle,
      department,
      salary: Number(salary) || 0,
      dateOfJoining,
      progress,
      progressNotes,
      timeIn,
      timeOut
    });

    if (!updated) return res.status(404).send('Employee not found');
    const role = req.query.role || '';
    res.redirect(`/employees?role=${role}`);
  } catch (err) {
    console.error(err);
    res.status(400).send('Error updating employee: ' + err.message);
  }
});

app.post('/employees/delete/:id', async (req, res) => {
  try {
    const role = req.query.role || '';
    await deleteEmployeeById(req.params.id);
    res.redirect(`/employees?role=${role}`);
  } catch (err) {
    console.error(err);
    res.status(500).send('Server Error');
  }
});

// Redirect aliases for the new dashboard structure
app.get('/employee-dashboard', (req, res) => {
  const role = req.query.role || '';
  res.redirect(`/employees?role=${encodeURIComponent(role)}`);
});

app.get('/organization-dashboard', (req, res) => {
  const role = req.query.role || 'admin';
  const user = req.query.user || 'Admin';
  const org = req.query.org || 'Organization';
  res.redirect(`/dashboard?role=${encodeURIComponent(role)}&user=${encodeURIComponent(user)}&org=${encodeURIComponent(org)}`);
});

// ===== ORGANIZATION DASHBOARD ROUTES =====
app.get('/dashboard', async (req, res) => {
  try {
    const user = req.query.user || 'Admin';
    const org = req.query.org || 'Organization';
    const role = req.query.role || 'admin';

    const employees = await getEmployees();
    const Task = require('./models/Task');

    // Calculate statistics
    const totalEmployees = employees.length;
    const adminCount = employees.filter(emp => emp.role === 'admin').length;
    const employeeCount = totalEmployees - adminCount;
    const overallProgress = totalEmployees > 0 
      ? Math.round(employees.reduce((sum, emp) => sum + (emp.progress || 0), 0) / totalEmployees)
      : 0;

    // Get tasks by department
    const departments = [...new Set(employees.map(emp => emp.department))];
    let departmentTasks = {};

    if (dbConnected) {
      for (const dept of departments) {
        const tasks = await Task.find({ department: dept }).lean();
        departmentTasks[dept] = tasks;
      }
    } else {
      // Fallback: create empty task arrays
      departments.forEach(dept => {
        departmentTasks[dept] = [];
      });
    }

    res.render('organizationDashboard', {
      user,
      org,
      role,
      totalEmployees,
      adminCount,
      employeeCount,
      overallProgress,
      departmentTasks
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).send('Server Error: ' + err.message);
  }
});

// Add task form - both with and without department parameter
app.get('/dashboard/add-task', (req, res) => {
  const role = req.query.role || 'admin';
  if (role !== 'admin') {
    return res.status(403).send('Access Denied. Only admins can create tasks.');
  }
  res.render('addTask', { role, department: '' });
});

app.get('/dashboard/add-task/:dept', (req, res) => {
  const role = req.query.role || 'admin';
  if (role !== 'admin') {
    return res.status(403).send('Access Denied. Only admins can create tasks.');
  }
  const dept = req.params.dept ? req.params.dept.replace(/-/g, ' ') : '';
  res.render('addTask', { role, department: dept });
});

// Create new task
app.post('/dashboard/add-task', async (req, res) => {
  try {
    const role = req.query.role || 'admin';
    if (role !== 'admin') {
      return res.status(403).send('Access Denied');
    }

    const { title, description, department, targetProgress, priority, dueDate } = req.body;
    const Task = require('./models/Task');

    if (dbConnected) {
      const newTask = new Task({
        title,
        description,
        department,
        targetProgress: Number(targetProgress) || 50,
        priority: priority || 'Medium',
        dueDate: new Date(dueDate),
        status: 'Pending'
      });
      await newTask.save();
    }

    res.redirect('/dashboard?role=admin');
  } catch (err) {
    console.error('Add task error:', err);
    res.status(500).send('Error creating task: ' + err.message);
  }
});

// Edit task
app.get('/dashboard/edit-task/:taskId', async (req, res) => {
  try {
    const role = req.query.role || 'admin';
    if (role !== 'admin') {
      return res.status(403).send('Access Denied');
    }

    const Task = require('./models/Task');
    if (dbConnected) {
      const task = await Task.findById(req.params.taskId);
      if (!task) return res.status(404).send('Task not found');
      res.render('editTask', { task, role });
    } else {
      res.status(400).send('Database not connected. Cannot edit tasks offline.');
    }
  } catch (err) {
    console.error('Edit task error:', err);
    res.status(500).send('Server Error');
  }
});

// Update task
app.post('/dashboard/edit-task/:taskId', async (req, res) => {
  try {
    const role = req.query.role || 'admin';
    if (role !== 'admin') {
      return res.status(403).send('Access Denied');
    }

    const { title, description, targetProgress, currentProgress, priority, status, dueDate } = req.body;
    const Task = require('./models/Task');

    if (dbConnected) {
      await Task.findByIdAndUpdate(req.params.taskId, {
        title,
        description,
        targetProgress: Number(targetProgress) || 50,
        currentProgress: Number(currentProgress) || 0,
        priority,
        status,
        dueDate: new Date(dueDate),
        updatedAt: new Date()
      });
    }

    res.redirect('/dashboard?role=admin');
  } catch (err) {
    console.error('Update task error:', err);
    res.status(500).send('Error updating task');
  }
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
