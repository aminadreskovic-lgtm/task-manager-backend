const express = require("express");
const {
  protect,
  adminOnly
} = require("../middlewares/authMiddleware");

const {
  getDashboardData,
  getUserDashboardData,
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  updateTaskStatus,
  updateTaskChecklist,
  autoUpdateTaskStatus,   // ➜ NOVO
  getUserTasks
} = require("../controllers/taskController");

const router = express.Router();

// ------------------------------------
// DASHBOARD ROUTES
// ------------------------------------
router.get("/dashboard-data", protect, getDashboardData);
router.get("/user-dashboard-data", protect, getUserDashboardData);

// ------------------------------------
// USER → ONLY THEIR TASKS
// (MORA BITI IZNAD /:id !!!)
// ------------------------------------
router.get("/user", protect, getUserTasks);

// ------------------------------------
// TASK CRUD
// ------------------------------------
router.get("/", protect, getTasks);                  // get all tasks
router.get("/:id", protect, getTaskById);            // get task by ID
router.post("/", protect, adminOnly, createTask);    // create task
router.put("/:id", protect, updateTask);             // update task
router.delete("/:id", protect, adminOnly, deleteTask);

// ------------------------------------
// TASK STATUS & CHECKLIST
// ------------------------------------
router.put("/:id/status", protect, updateTaskStatus);       // manual status update
router.put("/:id/todo", protect, updateTaskChecklist);      // checklist update

// ------------------------------------
// AUTO STATUS UPDATE (NOVO)
// ------------------------------------
router.put("/:id/auto-status", protect, autoUpdateTaskStatus);

module.exports = router;
