const express = require("express");
const { adminOnly, protect } = require("../middlewares/authMiddleware");
const { 
  getUsers, 
  getUserById, 
  deleteUserById 
} = require("../controllers/userController");
const User = require("../models/User");

const router = express.Router();

// ---------------------------
// EXISTING USER ROUTES
// ---------------------------

// Get all users (Admin only)
router.get("/", protect, adminOnly, getUsers);

// Get user by ID
router.get("/:id", protect, getUserById);

// Delete user by ID (Admin only)
router.delete("/:id", protect, adminOnly, deleteUserById);


// ----------------------------------------------------------
// ⭐ NEW ROUTE — FORCE UPDATE PROFILE IMAGE (Admin only)
// ----------------------------------------------------------
router.put("/update-image/:id", protect, adminOnly, async (req, res) => {
  try {
    const { profileImageUrl } = req.body;

    if (!profileImageUrl) {
      return res.status(400).json({ message: "Image URL is required" });
    }

    // Update the user
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { profileImageUrl: profileImageUrl.trim() },
      { new: true }
    );

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({
      message: "Image updated successfully",
      user,
    });

  } catch (error) {
    console.error("Update image error:", error);
    return res.status(500).json({ message: "Server error", error });
  }
});


// Export router
module.exports = router;
