const express = require('express');
const router = express.Router();
const { createReview, getDriverReviews } = require('../controllers/reviewController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validateMiddleware');
const { createReviewSchema } = require('../validators/ride.schema');
const { objectIdParamSchema } = require('../validators/common.schema');

router.post('/', protect, authorizeRoles('passenger'), validate(createReviewSchema, 'body'), createReview);
router.get('/driver/:id', protect, validate(objectIdParamSchema, 'params'), getDriverReviews);

module.exports = router;
