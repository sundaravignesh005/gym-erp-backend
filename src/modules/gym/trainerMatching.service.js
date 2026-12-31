const Member = require('./member.model');
const Trainer = require('./trainer.model');
const TrainerAssignment = require('./trainerAssignment.model');
const ApiError = require('../../utils/ApiError');


function calculateMatchScore(member, trainer, trainerMemberCount) {
  const scores = {
    goalMatch: 0,
    experienceMatch: 0,
    availabilityMatch: 0,
    preferenceMatch: 0,
    workloadScore: 0,
  };

  const weights = {
    goalMatch: 0.35, // 35% - Most important
    experienceMatch: 0.25, // 25%
    availabilityMatch: 0.20, // 20%
    preferenceMatch: 0.15, /*  */
    workloadScore: 0.05, //
  };

  // 1. GOAL MATCH (35%)
  if (member.fitnessProfile?.fitnessGoals?.length && trainer.skillCategories?.length) {
    const memberGoals = member.fitnessProfile.fitnessGoals;
    const trainerSkills = trainer.skillCategories;

    // Map goals to skills
    const goalSkillMap = {
      WEIGHT_LOSS: 'WEIGHT_LOSS',
      MUSCLE_GAIN: 'MUSCLE_GAIN',
      ENDURANCE: 'ENDURANCE_TRAINING',
      FLEXIBILITY: 'FLEXIBILITY_TRAINING',
      STRENGTH: 'STRENGTH_TRAINING',
      SPORTS_SPECIFIC: 'SPORTS_SPECIFIC',
      REHABILITATION: 'REHABILITATION',
      GENERAL_FITNESS: 'FUNCTIONAL_TRAINING',
    };

    let matchedGoals = 0;
    memberGoals.forEach((goal) => {
      const mappedSkill = goalSkillMap[goal];
      if (mappedSkill && trainerSkills.includes(mappedSkill)) {
        matchedGoals++;
      }
    });

    scores.goalMatch = memberGoals.length > 0 
      ? (matchedGoals / memberGoals.length) * 100 
      : 50;
  } else {
    scores.goalMatch = 50; // Neutral if no data
  }

  // 2. EXPERIENCE MATCH (25%)
  if (member.fitnessProfile?.fitnessLevel && trainer.expertiseLevel) {
    const memberLevel = member.fitnessProfile.fitnessLevel;
    const trainerExpertise = trainer.expertiseLevel;

    if (memberLevel === 'BEGINNER' && trainerExpertise.beginners) {
      scores.experienceMatch = 100;
    } else if (memberLevel === 'INTERMEDIATE' && trainerExpertise.intermediate) {
      scores.experienceMatch = 100;
    } else if (memberLevel === 'ADVANCED' && trainerExpertise.advanced) {
      scores.experienceMatch = 100;
    } else if (memberLevel === 'INTERMEDIATE' && trainerExpertise.beginners) {
      scores.experienceMatch = 70; // Can work but not ideal
    } else if (memberLevel === 'BEGINNER' && trainerExpertise.intermediate) {
      scores.experienceMatch = 60;
    } else {
      scores.experienceMatch = 30; // Mismatch
    }
  } else {
    scores.experienceMatch = 50;
  }

  // 3. AVAILABILITY MATCH (20%)
  if (member.fitnessProfile?.availability && trainer.availability) {
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    let matchedSlots = 0;
    let totalMemberSlots = 0;

    days.forEach((day) => {
      const memberSlots = member.fitnessProfile.availability[day] || [];
      const trainerAvailable = trainer.availability[day]?.available;
      const trainerSlots = trainer.availability[day]?.slots || [];

      totalMemberSlots += memberSlots.length;

      if (trainerAvailable && memberSlots.length > 0) {
        // Check if any member slot overlaps with trainer slots
        memberSlots.forEach((memberSlot) => {
          // Simple match: if trainer has slots on that day, it's a potential match
          if (trainerSlots.length > 0) {
            matchedSlots++;
          } else {
            // If trainer is available but no specific slots, give partial credit
            matchedSlots += 0.5;
          }
        });
      }
    });

    scores.availabilityMatch = totalMemberSlots > 0 
      ? (matchedSlots / totalMemberSlots) * 100 
      : 50;
  } else {
    scores.availabilityMatch = 50;
  }

  // 4. PREFERENCE MATCH (15%)
  if (member.fitnessProfile?.trainingPreferences?.length && trainer.preferredTrainingStyle?.length) {
    const memberPrefs = member.fitnessProfile.trainingPreferences;
    const trainerPrefs = trainer.preferredTrainingStyle;

    const matchedPrefs = memberPrefs.filter((pref) => trainerPrefs.includes(pref)).length;
    scores.preferenceMatch = memberPrefs.length > 0 
      ? (matchedPrefs / memberPrefs.length) * 100 
      : 50;
  } else {
    scores.preferenceMatch = 50;
  }

  // 5. WORKLOAD SCORE (5%)
  const capacity = trainer.maxMemberCapacity || 20;
  const currentLoad = trainerMemberCount || 0;
  const loadPercentage = (currentLoad / capacity) * 100;

  if (loadPercentage < 50) {
    scores.workloadScore = 100; // Low load, great availability
  } else if (loadPercentage < 75) {
    scores.workloadScore = 70; // Moderate load
  } else if (loadPercentage < 90) {
    scores.workloadScore = 40; // High load
  } else {
    scores.workloadScore = 10; // Near capacity
  }

  // Calculate total weighted score
  const totalScore =
    scores.goalMatch * weights.goalMatch +
    scores.experienceMatch * weights.experienceMatch +
    scores.availabilityMatch * weights.availabilityMatch +
    scores.preferenceMatch * weights.preferenceMatch +
    scores.workloadScore * weights.workloadScore;

  return {
    totalScore: Math.round(totalScore),
    breakdown: scores,
    weights,
  };
}

/**
 * Generate explanation for the match
 */
function generateMatchExplanation(scores, member, trainer, trainerMemberCount) {
  const reasons = [];

  // Goal match explanation
  if (scores.goalMatch >= 80) {
    reasons.push(`Strong match for fitness goals (${Math.round(scores.goalMatch)}%)`);
  } else if (scores.goalMatch >= 60) {
    reasons.push(`Good match for fitness goals (${Math.round(scores.goalMatch)}%)`);
  } else if (scores.goalMatch < 40) {
    reasons.push(`Limited goal alignment (${Math.round(scores.goalMatch)}%)`);
  }

  // Experience match explanation
  if (scores.experienceMatch >= 90) {
    reasons.push(`Perfect expertise level match`);
  } else if (scores.experienceMatch >= 60) {
    reasons.push(`Compatible experience level`);
  } else {
    reasons.push(`Experience level mismatch`);
  }

  // Availability
  if (scores.availabilityMatch >= 70) {
    reasons.push(`Good schedule compatibility`);
  } else if (scores.availabilityMatch < 40) {
    reasons.push(`Limited schedule overlap`);
  }

  // Workload
  const capacity = trainer.maxMemberCapacity || 20;
  const currentLoad = trainerMemberCount || 0;
  const loadPercentage = (currentLoad / capacity) * 100;

  if (loadPercentage < 50) {
    reasons.push(`Low current workload (${currentLoad}/${capacity} members)`);
  } else if (loadPercentage >= 90) {
    reasons.push(`⚠️ Near capacity (${currentLoad}/${capacity} members)`);
  }

  // Preferences
  if (scores.preferenceMatch >= 70) {
    reasons.push(`Training style preferences align well`);
  }

  return reasons;
}

/**
 * Recommend trainers for a member
 */
async function recommendTrainersForMember(memberId) {
  const member = await Member.findById(memberId);
  
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }

  // Get all active trainers
  const trainers = await Trainer.find({ status: 'ACTIVE' });

  if (trainers.length === 0) {
    throw new ApiError(404, 'No active trainers available');
  }

  // Calculate member count for each trainer
  const trainerMemberCounts = {};
  for (const trainer of trainers) {
    const count = await Member.countDocuments({ 
      assignedTrainer: trainer._id,
      status: 'ACTIVE'
    });
    trainerMemberCounts[trainer._id] = count;
  }

  // Calculate match scores for all trainers
  const recommendations = trainers.map((trainer) => {
    const trainerMemberCount = trainerMemberCounts[trainer._id] || 0;
    const matchResult = calculateMatchScore(member, trainer, trainerMemberCount);
    const explanation = generateMatchExplanation(
      matchResult.breakdown,
      member,
      trainer,
      trainerMemberCount
    );

    return {
      trainer: {
        _id: trainer._id,
        trainerCode: trainer.trainerCode,
        firstName: trainer.firstName,
        lastName: trainer.lastName,
        fullName: `${trainer.firstName} ${trainer.lastName}`,
        email: trainer.email,
        phone: trainer.phone,
        specialization: trainer.specialization,
        certifications: trainer.certifications,
        experience: trainer.experience,
        skillCategories: trainer.skillCategories,
        expertiseLevel: trainer.expertiseLevel,
        preferredTrainingStyle: trainer.preferredTrainingStyle,
        maxMemberCapacity: trainer.maxMemberCapacity,
        currentMemberCount: trainerMemberCount,
      },
      matchScore: matchResult.totalScore,
      scoreBreakdown: matchResult.breakdown,
      weights: matchResult.weights,
      explanation,
      isCurrentTrainer: member.assignedTrainer?.toString() === trainer._id.toString(),
    };
  });

  // Sort by match score (highest first)
  recommendations.sort((a, b) => b.matchScore - a.matchScore);

  return {
    member: {
      _id: member._id,
      memberCode: member.memberCode,
      fullName: `${member.firstName} ${member.lastName}`,
      fitnessProfile: member.fitnessProfile,
      currentTrainer: member.assignedTrainer,
    },
    recommendations,
    totalTrainers: recommendations.length,
  };
}

/**
 * Assign trainer to member
 */
async function assignTrainerToMember(memberId, trainerId, assignmentData = {}) {
  const member = await Member.findById(memberId);
  if (!member) {
    throw new ApiError(404, 'Member not found');
  }

  const trainer = await Trainer.findById(trainerId);
  if (!trainer) {
    throw new ApiError(404, 'Trainer not found');
  }

  if (trainer.status !== 'ACTIVE') {
    throw new ApiError(400, 'Trainer is not active');
  }

  // Check trainer capacity
  const currentMemberCount = await Member.countDocuments({
    assignedTrainer: trainerId,
    status: 'ACTIVE',
  });

  if (currentMemberCount >= (trainer.maxMemberCapacity || 20)) {
    throw new ApiError(400, 'Trainer has reached maximum capacity');
  }

  // Unassign previous trainer assignment if exists
  if (member.assignedTrainer) {
    await TrainerAssignment.updateMany(
      { member: memberId, isActive: true },
      { isActive: false, unassignedDate: new Date() }
    );
  }

  // Calculate match score for history
  const matchResult = calculateMatchScore(member, trainer, currentMemberCount);

  // Create new assignment record
  const assignment = new TrainerAssignment({
    member: memberId,
    trainer: trainerId,
    matchingScore: matchResult.totalScore,
    matchingDetails: matchResult.breakdown,
    assignmentReason: assignmentData.reason || 'SMART_MATCH',
    assignedBy: assignmentData.assignedBy,
    notes: assignmentData.notes,
  });

  await assignment.save();

  // Update member's assigned trainer
  member.assignedTrainer = trainerId;
  await member.save();

  // Populate and return
  await assignment.populate('member trainer');

  return assignment;
}

/**
 * Get assignment history for a member
 */
async function getAssignmentHistory(memberId) {
  const assignments = await TrainerAssignment.find({ member: memberId })
    .populate('trainer', 'firstName lastName trainerCode email phone')
    .sort({ assignedDate: -1 });

  return assignments;
}

/**
 * Get current assignments for a trainer
 */
async function getTrainerAssignments(trainerId) {
  const assignments = await TrainerAssignment.find({
    trainer: trainerId,
    isActive: true,
  })
    .populate('member', 'firstName lastName memberCode email phone fitnessProfile')
    .sort({ assignedDate: -1 });

  return assignments;
}

module.exports = {
  calculateMatchScore,
  recommendTrainersForMember,
  assignTrainerToMember,
  getAssignmentHistory,
  getTrainerAssignments,
};
