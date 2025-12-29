const Task = require("../models/Task");

// -----------------------------
//  GET ALL TASKS (ADMIN & USER)
// -----------------------------
const getTasks = async (req, res) => {
  try {
    const { status } = req.query;
    let filter = {};

    if (status) filter.status = status;

    let tasks;

    if (req.user.role === "admin") {
      tasks = await Task.find(filter).populate(
        "assignedTo",
        "name email profileImageUrl"
      );
    } else {
      tasks = await Task.find({ assignedTo: req.user._id, ...filter }).populate(
        "assignedTo",
        "name email profileImageUrl"
      );
    }

    tasks = await Promise.all(
      tasks.map(async (task) => {
        const completedCount = task.todoChecklist.filter(
          (item) => item.completed
        ).length;

        return {
          ...task._doc,
          completedCount,
        };
      })
    );

    const allTasks = await Task.countDocuments(
      req.user.role === "admin" ? {} : { assignedTo: req.user._id }
    );

    const pendingTasks = await Task.countDocuments({
      status: "Pending",
      ...(req.user.role !== "admin" && { assignedTo: req.user._id }),
    });

    const inProgressTasks = await Task.countDocuments({
      status: "In Progress",
      ...(req.user.role !== "admin" && { assignedTo: req.user._id }),
    });

    const completedTasks = await Task.countDocuments({
      status: "Completed",
      ...(req.user.role !== "admin" && { assignedTo: req.user._id }),
    });

    return res.json({
      tasks,
      summary: {
        all: allTasks,
        pending: pendingTasks,
        inProgress: inProgressTasks,
        completed: completedTasks,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// -----------------------------
//  GET TASK BY ID
// -----------------------------
const getTaskById = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id).populate(
      "assignedTo",
      "name email profileImageUrl"
    );

    if (!task) return res.status(404).json({ message: "Task not found" });

    res.json(task);
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// -----------------------------
//  CREATE TASK (ADMIN)
// -----------------------------
const createTask = async (req, res) => {
  try {
    const {
      title,
      description,
      priority,
      dueDate,
      assignedTo,
      attachments,
      todoChecklist,
    } = req.body;

    if (!Array.isArray(assignedTo)) {
      return res
        .status(400)
        .json({ message: "assignedTo must be an array of user IDs" });
    }

    const task = await Task.create({
      title,
      description,
      priority,
      dueDate,
      assignedTo,
      createdBy: req.user._id,
      todoChecklist,
      attachments,
    });

    const populated = await Task.findById(task._id).populate(
      "assignedTo",
      "name email profileImageUrl"
    );

    return res.status(201).json({
      message: "Task created successfully",
      task: populated,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// -----------------------------
//  UPDATE TASK (ADMIN ONLY)
// -----------------------------
const updateTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    task.title = req.body.title || task.title;
    task.description = req.body.description || task.description;
    task.priority = req.body.priority || task.priority;
    task.dueDate = req.body.dueDate || task.dueDate;
    task.todoChecklist = req.body.todoChecklist || task.todoChecklist;
    task.attachments = req.body.attachments || task.attachments;

    if (req.body.assignedTo) {
      if (!Array.isArray(req.body.assignedTo)) {
        return res
          .status(400)
          .json({ message: "assignedTo must be an array of user IDs" });
      }
      task.assignedTo = req.body.assignedTo;
    }

    await task.save();

    const updatedTask = await Task.findById(task._id).populate(
      "assignedTo",
      "name email profileImageUrl"
    );

    return res.json({
      message: "Task updated successfully",
      task: updatedTask,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// -----------------------------
//  DELETE TASK
// -----------------------------
const deleteTask = async (req, res) => {
  try {
    const task = await Task.findByIdAndDelete(req.params.id);

    if (!task) return res.status(404).json({ message: "Task not found" });

    return res.json({ message: "Task deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// -----------------------------
//  UPDATE STATUS MANUALLY
// -----------------------------
const updateTaskStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    const isAssigned = task.assignedTo.some(
      (userId) => userId.toString() === req.user._id.toString()
    );

    if (!isAssigned && req.user.role !== "admin") {
      return res
        .status(403)
        .json({ message: "Not authorized to update this task" });
    }

    task.status = status || task.status;

    if (status === "Completed") {
      task.todoChecklist.forEach((item) => (item.completed = true));
      task.progress = 100;
    }

    await task.save();

    return res.json({
      message: "Task status updated successfully",
      task,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// -----------------------------
//  UPDATE CHECKLIST (OLD LOGIC)
// -----------------------------
const updateTaskChecklist = async (req, res) => {
  try {
    const { todoChecklist } = req.body;

    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    if (!task.assignedTo.includes(req.user._id) && req.user.role !== "admin") {
      return res.status(403).json({ message: "Not authorized" });
    }

    task.todoChecklist = todoChecklist;

    const completedCount = todoChecklist.filter((i) => i.completed).length;
    const totalItems = todoChecklist.length;

    task.progress =
      totalItems > 0 ? Math.round((completedCount / totalItems) * 100) : 0;

    task.status =
      task.progress === 100
        ? "Completed"
        : task.progress > 0
        ? "In Progress"
        : "Pending";

    await task.save();

    const updatedTask = await Task.findById(req.params.id).populate(
      "assignedTo",
      "name email profileImageUrl"
    );

    return res.json({
      message: "Checklist updated successfully",
      task: updatedTask,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// -----------------------------
//  AUTO UPDATE STATUS (NEW)
// -----------------------------
const autoUpdateTaskStatus = async (req, res) => {
  try {
    const { todoChecklist } = req.body;

    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    if (!task.assignedTo.includes(req.user._id) && req.user.role !== "admin") {
      return res.status(403).json({ message: "Not authorized" });
    }

    task.todoChecklist = todoChecklist;

    const completed = todoChecklist.filter((i) => i.completed).length;
    const total = todoChecklist.length;

    if (completed === total) task.status = "Completed";
    else if (completed > 0) task.status = "In Progress";
    else task.status = "Pending";

    await task.save();

    const updatedTask = await Task.findById(task._id).populate(
      "assignedTo",
      "name email profileImageUrl"
    );

    return res.json({
      message: "Status updated",
      task: updatedTask,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// -----------------------------
//  ADMIN DASHBOARD DATA
// -----------------------------
const getDashboardData = async (req, res) => {
  try {
    const total = await Task.countDocuments();
    const completed = await Task.countDocuments({ status: "Completed" });
    const pending = await Task.countDocuments({ status: "Pending" });

    const taskStatuses = ["Pending", "In Progress", "Completed"];

    const taskDistributionRaw = await Task.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const taskDistribution = taskStatuses.reduce((acc, status) => {
      acc[status.replace(/\s+/g, "_").toLowerCase()] =
        taskDistributionRaw.find((i) => i._id === status)?.count || 0;
      return acc;
    }, {});

    taskDistribution.all = total;

    const taskPriorities = ["Low", "Medium", "High"];

    const priorityRaw = await Task.aggregate([
      { $group: { _id: "$priority", count: { $sum: 1 } } },
    ]);

    const priorityDistribution = taskPriorities.reduce((acc, priority) => {
      acc[priority] =
        priorityRaw.find(
          (i) => i._id?.toLowerCase() === priority.toLowerCase()
        )?.count || 0;
      return acc;
    }, {});

    const recentTasks = await Task.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .populate("assignedTo", "name email profileImageUrl");

    return res.status(200).json({
      statistics: {
        total,
        completed,
        pending,
      },
      charts: {
        taskDistribution,
        taskPriorityLevels: priorityDistribution,
      },
      recentTasks,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// -----------------------------
//  USER DASHBOARD DATA
// -----------------------------
const getUserDashboardData = async (req, res) => {
  try {
    const userId = req.user._id;

    const total = await Task.countDocuments({ assignedTo: userId });
    const pending = await Task.countDocuments({
      assignedTo: userId,
      status: "Pending",
    });
    const completed = await Task.countDocuments({
      assignedTo: userId,
      status: "Completed",
    });

    const taskStatuses = ["Pending", "In Progress", "Completed"];

    const distRaw = await Task.aggregate([
      { $match: { assignedTo: userId } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const taskDistribution = taskStatuses.reduce((acc, status) => {
      acc[status.replace(/\s+/g, "_").toLowerCase()] =
        distRaw.find((i) => i._id === status)?.count || 0;
      return acc;
    }, {});

    taskDistribution.all = total;

    const priorities = ["Low", "Medium", "High"];

    const priorityRaw = await Task.aggregate([
      { $match: { assignedTo: userId } },
      { $group: { _id: "$priority", count: { $sum: 1 } } },
    ]);

    priorityRaw.forEach((i) => {
      i._id = i._id?.toLowerCase();
    });

    const priorityDistribution = priorities.reduce((acc, priority) => {
      acc[priority] =
        priorityRaw.find(
          (i) => i._id === priority.toLowerCase()
        )?.count || 0;
      return acc;
    }, {});

    const recentTasks = await Task.find({ assignedTo: userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .select("title status priority createdAt dueDate");

    return res.status(200).json({
      statistics: {
        total,
        pending,
        completed,
      },
      charts: {
        taskDistribution,
        taskPriorityLevels: priorityDistribution,
      },
      recentTasks,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// -----------------------------
//  USER TASK LIST
// -----------------------------
const getUserTasks = async (req, res) => {
  try {
    const userId = req.user._id;
    const { status } = req.query;

    let filter = { assignedTo: userId };
    if (status) filter.status = status;

    const tasks = await Task.find(filter)
      .populate("assignedTo", "name email profileImageUrl")
      .sort({ createdAt: -1 });

    const summary = {
      all: tasks.length,
      pending: tasks.filter((t) => t.status === "Pending").length,
      inProgress: tasks.filter((t) => t.status === "In Progress").length,
      completed: tasks.filter((t) => t.status === "Completed").length,
    };

    return res.status(200).json({
      tasks,
      summary,
    });
  } catch (error) {
    console.error("Error fetching user tasks:", error);
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

module.exports = {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  updateTaskStatus,
  updateTaskChecklist,
  autoUpdateTaskStatus,
  getDashboardData,
  getUserDashboardData,
  getUserTasks,
};
