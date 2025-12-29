const Task = require('../models/Task');
const User = require('../models/User');
const excelJS = require('exceljs');

// @desc Export all tasks as an  Excel file
// @route GET /api/reports/export/tasks
// @access Private/Admin
const exportTasksReport = async (req, res) => {
  try {
    const tasks = await Task.find().populate('assignedTo', 'name email');

    const workbook = new excelJS.Workbook();
    const worksheet = workbook.addWorksheet('Tasks Report');

    // Define columns
    worksheet.columns = [
      { header: 'ID', key: '_id', width: 30 },
      { header: 'Title', key: 'title', width: 30 },
      { header: 'Description', key: 'description', width: 50 },
      { header: 'Due Date', key: 'dueDate', width: 20 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Priority', key: 'priority', width: 10 },
      { header: 'Assigned To', key: 'assignedTo', width: 30 },
      { header: 'Created At', key: 'createdAt', width: 20 },
    ];

    tasks.forEach((task) => {
       const assignedTo = Array.isArray(task.assignedTo)
  ? task.assignedTo.map(u => `${u.name} (${u.email})`).join(", ")
  : "Unassigned";
;

      worksheet.addRow({
        _id: task._id,
        title: task.title,
        description: task.description,
        dueDate: task.dueDate,
        status: task.status,
        priority: task.priority,
        assignedTo: assignedTo || 'Unassigned',
        createdAt: task.createdAt,
      });
    });

    res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
        'Content-Disposition',
        'attachment; filename="tasks_report.xlsx"'

    );
    
    return workbook.xlsx.write(res).then(() => {
        res.end();
    });
  }catch (error) {
    res.status(500).json({ message: 'Error exporting tasks', error: error.message });
  }
};

// @desc Export user-task report as an Excel file
// @route GET /api/reports/export/users
// @access Private/Admin
const exportUsersReport = async (req, res) => {
  try {
    // Fetch users
    const users = await User.find().lean();

    // Fetch tasks assigned to users
    const userTasks = await Task.find().populate(
      "assignedTo",
      "name email"
    );

    const userTaskMap = {};

    // Initialize map
    users.forEach((user) => {
      userTaskMap[user._id] = {
        name: user.name,
        email: user.email,
        taskCount: 0,
        pendingTasks: 0,
        inProgressTasks: 0,
        completedTasks: 0,
      };
    });

    // Count tasks per user
    userTasks.forEach((task) => {
      if (task.assignedTo) {
        task.assignedTo.forEach((assignedUser) => {
          if (userTaskMap[assignedUser._id]) {
            userTaskMap[assignedUser._id].taskCount += 1;

            if (task.status === "Pending") {
              userTaskMap[assignedUser._id].pendingTasks += 1;
            } else if (task.status === "In-progress") {
              userTaskMap[assignedUser._id].inProgressTasks += 1;
            } else if (task.status === "Completed") {
              userTaskMap[assignedUser._id].completedTasks += 1;
            }
          }
        });
      }
    });

    // Build Excel
    const workbook = new excelJS.Workbook();
    const worksheet = workbook.addWorksheet("Users Task Report");

    worksheet.columns = [
      { header: "User Name", key: "name", width: 30 },
      { header: "Email", key: "email", width: 30 },
      { header: "Total Assigned Tasks", key: "taskCount", width: 20 },
      { header: "Pending Tasks", key: "pendingTasks", width: 15 },
      { header: "In-progress Tasks", key: "inProgressTasks", width: 18 },
      { header: "Completed Tasks", key: "completedTasks", width: 18 },
    ];

    Object.values(userTaskMap).forEach((user) => {
      worksheet.addRow(user);
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="users_report.xlsx"'
    );

    return workbook.xlsx.write(res).then(() => {
      res.end();
    });

  } catch (error) {
    res.status(500).json({
      message: "Error exporting tasks",
      error: error.message
    });
  }
};

module.exports = {
  exportTasksReport,
  exportUsersReport,
};
