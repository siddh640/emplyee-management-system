const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: true,
    trim: true
  },
  lastName: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  jobTitle: {
    type: String,
    required: true
  },
  department: {
    type: String,
    required: true
  },
  salary: {
    type: Number,
    required: true,
    min: 0
  },
  dateOfJoining: {
    type: Date,
    required: true,
    default: Date.now
  },
  progress: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  progressNotes: {
    type: String,
    trim: true,
    default: ''
  },
  currentSession: {
    status: {
      type: String,
      enum: ['Off Duty', 'Working', 'On Break', 'Checked Out'],
      default: 'Off Duty'
    },
    checkIn: {
      type: Date,
      default: null
    },
    checkOut: {
      type: Date,
      default: null
    },
    breakStart: {
      type: Date,
      default: null
    },
    breaks: {
      type: [
        {
          start: Date,
          end: Date,
          minutes: Number
        }
      ],
      default: []
    },
    totalBreakMinutes: {
      type: Number,
      default: 0
    }
  },
  attendanceLog: {
    type: [
      {
        date: {
          type: Date,
          default: Date.now
        },
        checkIn: Date,
        checkOut: Date,
        totalWorkMinutes: Number,
        totalBreakMinutes: Number,
        breaks: [
          {
            start: Date,
            end: Date,
            minutes: Number
          }
        ]
      }
    ],
    default: []
  },
  timeIn: {
    type: Date,
    default: null
  },
  timeOut: {
    type: Date,
    default: null
  },
  role: {
    type: String,
    enum: ['employee', 'admin'],
    default: 'employee'
  }
});

module.exports = mongoose.model('Employee', employeeSchema);
