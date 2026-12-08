const express = require('express');
const router = express.Router();
const {
  getSavedRides,
  getRecentSearches
} = require('../controllers/rideController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

// Enforce role authorization for passengers
router.use(protect, authorizeRoles('passenger'));

router.get('/passenger/saved-rides', getSavedRides);
router.get('/passenger/recent-searches', getRecentSearches);

module.exports = router;
