/**
 * Short explanations for game parameters, shown next to editor fields.
 * Based on the game's data/equipment/!help_equipment.txt and the comments
 * in firearm_attacktypes.xml. All times are in milliseconds.
 */

const ACCURACY =
  '100 = a shot cone the size of the enemy (all bullets hit), 50 = twice as wide (about half hit), 200 = half as wide.';

export const FIREARM_STAT_HELP = {
  accuracyStart: `Base accuracy at the start distance. ${ACCURACY}`,
  accuracyEnd: `Base accuracy at the end distance. ${ACCURACY}`,
  accuracyStartDist: 'Distance in meters where accuracyStart applies.',
  accuracyEndDist:
    'Distance in meters where accuracyEnd applies. Accuracy blends between the two.',
  roundsPerMagazine: 'Magazine size.',
  numPellets: 'Projectiles per shot. Shotguns use more than 1.',
  projectilesPerMagazine: 'Rounds in a launcher magazine (grenade launchers).',
  closedBolt: '1 = closed bolt, 0 = open bolt.',
  cyclicReload: '1 = reloads one round at a time, like a tube-fed shotgun.',
  reloadTime: 'Reload time when the magazine still has rounds.',
  reloadEmptyTime: 'Reload time from an empty magazine.',
  changeInTime: 'Time to switch to this weapon.',
  changeOutTime: 'Time to switch away from this weapon.',
  readyTime: 'Time to raise the weapon until it can fire.',
  guardTime: 'Time to go back to the guard (lowered) position.',
  suppressionScale: 'How much suppression its shots cause. 1 is normal.',
  suppressArea: '1 = can lay suppressive fire on an area.',
  audibleSoundRadius: 'How far away, in meters, enemies hear it.',
  efficiencyPercent: 'Overall effectiveness multiplier. 100 = normal.',
  meleeAttackDuration:
    'Melee: length of the attack animation. Scaled by meleeSpeedAdd.',
  meleeAttackCooldown: 'Melee: pause between attacks, including the animation.',
  meleeReach: 'Melee: minimum distance in meters to attack.',
  meleeDamageBonus: 'Melee: damage added to the base melee damage.',
  meleeStunBonus:
    'Melee: percent increase in stun time (also adds a third as much knockback).',
};

export const FIREARM_PARAM_HELP = {
  caliberInfoText: 'Caliber shown in the weapon info panel.',
  operationInfoText: 'Fire modes shown in the weapon info panel.',
  ejectingShellEntity: 'Casing that flies out when firing.',
  magazineEntity: 'Magazine model dropped when reloading.',
  ai_rangeMin: 'AI: closest distance in meters it likes to fight at.',
  ai_rangeOptimal: 'AI: preferred fighting distance in meters.',
  ai_rangeMax: 'AI: furthest distance in meters it will engage from.',
  ai_stopWhenShooting: 'AI: stop moving to shoot.',
  hasLaser: 'Shows a laser sight.',
  ignoresCover: 'Shots ignore cover.',
  suppressedSwitch:
    'Name of the suppressed (or unsuppressed) version the player can switch to.',
  suppressedImg: 'Icon shown for the suppressor attachment.',
};

export const MOBILITY_HELP = {
  moveSpeedModifierPercent:
    'Changes movement speed while carried, in percent. Negative is slower.',
  turnSpeedModifierPercent:
    'Changes turning speed while carried, in percent. Negative is slower.',
};

export const ATTACK_TYPE_HELP = {
  minAimTime:
    'Aim time against a close target, from weapon ready to the first shot.',
  maxAimTime:
    'Aim time against a far target. Blends with minAimTime by distance.',
  minShots:
    'Fewest shots per burst. Above 1, it keeps firing even if the target is down.',
  maxShots:
    'Most shots per burst (picked randomly between min and max). -1 = fire continuously.',
  resetTime: 'Pause after a burst before the next one starts.',
  roundsPerSecondOverride: "Replaces the weapon's fire rate when not 0.",
  roundsPerSecondAdd: 'Added to the fire rate.',
  accuracyAdd: "Added to the weapon's base accuracy. 0 = no change.",
  followupShotAccuracyAdd:
    'Recoil: added to accuracy for each shot after the first.',
  critChanceAdd: "Added to the ammo's critical hit chance, in percent.",
};

export const ATTACK_TYPES_HELP =
  'Each row picks an attack type (how the trooper aims and fires) for targets up to that many meters away. The game lists them from shortest to longest range, and 9999 covers everything beyond. Rows marked "off by default" are alternate fire modes the player can switch on.';
