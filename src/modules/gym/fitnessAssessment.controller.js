const fitnessAssessmentService = require('./fitnessAssessment.service');
const asyncHandler = require('../../utils/asyncHandler');
const { success } = require('../../utils/apiResponse');

/**
 * @route   POST /api/v1/gym/assessments
 * @desc    Create fitness assessment
 * @access  Private (Trainer/Admin)
 */
const createAssessment = asyncHandler(async (req, res) => {
  const assessment = await fitnessAssessmentService.createAssessment(req.body);
  success(res, {
    data: assessment,
    message: 'Fitness assessment created successfully',
    statusCode: 201,
  });
});

/**
 * @route   GET /api/v1/gym/assessments
 * @desc    Get all assessments
 * @access  Private
 */
const getAssessments = asyncHandler(async (req, res) => {
  const result = await fitnessAssessmentService.getAssessments({}, req.query);
  success(res, {
    data: result.assessments,
    message: 'Assessments retrieved successfully',
    meta: result.pagination,
  });
});

/**
 * @route   GET /api/v1/gym/assessments/:id
 * @desc    Get assessment by ID
 * @access  Private
 */
const getAssessmentById = asyncHandler(async (req, res) => {
  const assessment = await fitnessAssessmentService.getAssessmentById(
    req.params.id
  );
  success(res, {
    data: assessment,
    message: 'Assessment retrieved successfully',
  });
});

/**
 * @route   PUT /api/v1/gym/assessments/:id
 * @desc    Update assessment (Auto-assigns trainer and creates PT package after completion)
 * @access  Private (Trainer/Admin)
 */
const updateAssessment = asyncHandler(async (req, res) => {
  console.log('📝 Updating assessment:', req.params.id);
  console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
  
  const assessment = await fitnessAssessmentService.updateAssessment(
    req.params.id,
    req.body
  );
  
  console.log('📝 Assessment after update - trainer:', assessment.trainer);
  console.log('📝 Assessment after update - fitnessGoals:', assessment.fitnessGoals);
  
  // Auto-assign trainer based on completed assessment (only if no trainer assigned yet)
  if (!assessment.trainer && assessment.fitnessGoals?.length > 0) {
    try {
      console.log('🔄 Assessment completed, finding suitable trainer...');
      
      // Get member ID (handle both ObjectId and populated object)
      const memberId = assessment.member?._id || assessment.member;
      console.log('🔄 Member ID:', memberId);
      
      const trainerMatchingService = require('./trainerMatching.service');
      const result = await trainerMatchingService.recommendTrainersForMember(memberId);
      
      console.log('🔄 Trainer recommendations:', result?.recommendations?.length);
      
      if (result?.recommendations?.length > 0) {
        const topMatch = result.recommendations[0];
        console.log('🔄 Top match trainer:', topMatch.trainer.fullName, 'Score:', topMatch.matchScore);
        
        // Assign trainer to member
        await trainerMatchingService.assignTrainerToMember(
          memberId,
          topMatch.trainer._id,
          'SMART_MATCH',
          `Auto-assigned based on ${topMatch.matchScore}% match score after assessment completion`
        );
        
        // Update assessment with trainer
        assessment.trainer = topMatch.trainer._id;
        await assessment.save();
        
        console.log('✅ Trainer assigned:', topMatch.trainer.fullName);
        
        // Create 10-session PT package
        const PTPackage = require('./ptPackage.model');
        const ptPackage = await PTPackage.create({
          member: memberId,
          trainer: topMatch.trainer._id,
          packageName: 'Welcome Package - 10 Sessions',
          totalSessions: 10,
          price: 10000,
          startDate: new Date(),
          expiryDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        });
        
        console.log('✅ PT Package created:', ptPackage.packageCode);
        
        success(res, {
          data: { assessment, trainer: topMatch.trainer, ptPackage },
          message: 'Assessment updated! Trainer assigned and PT package created.',
        });
        return;
      } else {
        console.log('⚠️ No trainer recommendations found');
      }
    } catch (error) {
      console.log('❌ Auto-assignment failed:', error.message);
      console.error('❌ Full error:', error);
    }
  } else {
    if (assessment.trainer) {
      console.log('⚠️ Trainer already assigned, skipping auto-assignment');
    }
    if (!assessment.fitnessGoals || assessment.fitnessGoals.length === 0) {
      console.log('⚠️ No fitness goals provided, skipping trainer assignment');
    }
  }
  
  success(res, {
    data: assessment,
    message: 'Assessment updated successfully',
  });
});

/**
 * @route   DELETE /api/v1/gym/assessments/:id
 * @desc    Delete assessment
 * @access  Private (Admin)
 */
const deleteAssessment = asyncHandler(async (req, res) => {
  await fitnessAssessmentService.deleteAssessment(req.params.id);
  success(res, {
    data: null,
    message: 'Assessment deleted successfully',
  });
});

/**
 * @route   GET /api/v1/gym/assessments/member/:memberId/history
 * @desc    Get member's assessment history
 * @access  Private
 */
const getMemberAssessmentHistory = asyncHandler(async (req, res) => {
  const assessments = await fitnessAssessmentService.getMemberAssessmentHistory(
    req.params.memberId,
    req.query
  );
  success(res, {
    data: assessments,
    message: 'Assessment history retrieved successfully',
  });
});

/**
 * @route   GET /api/v1/gym/assessments/member/:memberId/progress
 * @desc    Get member's progress comparison
 * @access  Private
 */
const getMemberProgressComparison = asyncHandler(async (req, res) => {
  const comparison = await fitnessAssessmentService.getMemberProgressComparison(
    req.params.memberId
  );
  success(res, {
    data: comparison,
    message: 'Progress comparison retrieved successfully',
  });
});

/**
 * @route   GET /api/v1/gym/assessments/upcoming
 * @desc    Get upcoming assessments
 * @access  Private (Trainer/Admin)
 */
const getUpcomingAssessments = asyncHandler(async (req, res) => {
  const daysAhead = req.query.days || 7;
  const assessments = await fitnessAssessmentService.getUpcomingAssessments(
    parseInt(daysAhead)
  );
  success(res, {
    data: assessments,
    message: 'Upcoming assessments retrieved successfully',
  });
});

module.exports = {
  createAssessment,
  getAssessments,
  getAssessmentById,
  updateAssessment,
  deleteAssessment,
  getMemberAssessmentHistory,
  getMemberProgressComparison,
  getUpcomingAssessments,
};
