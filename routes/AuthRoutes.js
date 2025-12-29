const express = require("express");
console.log("AuthRoutes file is being used");
const upload = require("../middlewares/uploadMiddleware");

const {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
} = require("../controllers/authController");
const { protect } = require("../middlewares/authMiddleware");

const router = express.Router();

router.get("/test", (req, res) => {
  res.send("Auth route radi!");
});

// Auth routes
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/signup", registerUser);
router.get("/profile", protect, getUserProfile);
router.put("/profile", protect, updateUserProfile);

router.post(
  "/upload-image",
  protect,
  upload.single("image"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const profileImageUrl = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
      req.user.profileImageUrl = profileImageUrl;
      await req.user.save();

      return res.status(200).json({
        message: "Image uploaded successfully",
        profileImageUrl,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Server error" });
    }
  }
);

// =====================================
// GET LOGGED-IN USER  →  /api/auth/me
// =====================================
router.get("/me", protect, async (req, res) => {
  try {
    const user = {
      _id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      profileImageUrl: req.user.profileImageUrl || null,
    };

    return res.status(200).json(user);
  } catch (error) {
    console.error("ME ROUTE ERROR:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
