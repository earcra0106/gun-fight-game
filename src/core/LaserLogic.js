// ===== LaserLogic.js — Vector Reflection Engine =====
// Ray-casting with line-segment intersection and reflection via dot product.

import { CONFIG, VIRTUAL_W, VIRTUAL_H } from './State.js';

/**
 * Cast a laser ray, reflecting off mirrors.
 *
 * @param {object} origin - { x, y } start position
 * @param {object} direction - { x, y } normalized direction vector
 * @param {object[]} mirrors - array of { x1, y1, x2, y2, ownerId }
 * @param {object[]} playerHitBoxes - array of { x, y, radius, index }
 * @param {number} shooterIndex - index of the player who owns this laser
 * @returns {{ points: {x,y}[], hitPlayer: number|null, reflections: number }}
 */
export function castLaser(origin, direction, mirrors, playerHitBoxes, shooterIndex) {
  const points = [{ x: origin.x, y: origin.y }];
  let pos = { x: origin.x, y: origin.y };
  let dir = { x: direction.x, y: direction.y };
  let reflections = 0;
  let hitPlayer = null;

  for (let bounce = 0; bounce <= CONFIG.LASER_MAX_BOUNCES; bounce++) {
    // Find the nearest intersection among all mirrors and screen edges
    let nearest = null;
    let nearestDist = Infinity;
    let nearestNormal = null;
    let nearestMirrorId = -1;

    // Check mirrors
    for (let i = 0; i < mirrors.length; i++) {
      const m = mirrors[i];
      const hit = raySegmentIntersect(pos, dir, m.x1, m.y1, m.x2, m.y2);
      if (hit && hit.t > 0.1 && hit.t < nearestDist) {
        nearest = hit.point;
        nearestDist = hit.t;
        nearestNormal = hit.normal;
        nearestMirrorId = i;
      }
    }

    // Check screen boundaries (as reflective walls)
    const walls = getWallSegments();
    for (const wall of walls) {
      const hit = raySegmentIntersect(pos, dir, wall.x1, wall.y1, wall.x2, wall.y2);
      if (hit && hit.t > 0.1 && hit.t < nearestDist) {
        nearest = hit.point;
        nearestDist = hit.t;
        nearestNormal = hit.normal;
        nearestMirrorId = -1; // wall, not a mirror
      }
    }

    // Check player hitboxes (only the opponent)
    for (const ph of playerHitBoxes) {
      if (ph.index === shooterIndex) continue; // can't hit yourself
      const hitResult = rayCircleIntersect(pos, dir, ph.x, ph.y, ph.radius);
      if (hitResult && hitResult.t > 0.1 && hitResult.t < nearestDist) {
        // Player hit — terminate laser here
        points.push({ x: hitResult.point.x, y: hitResult.point.y });
        return { points, hitPlayer: ph.index, reflections };
      }
    }

    if (!nearest) {
      // Ray goes off to infinity — extend to a far point
      const farPoint = {
        x: pos.x + dir.x * 3000,
        y: pos.y + dir.y * 3000,
      };
      points.push(farPoint);
      break;
    }

    points.push({ x: nearest.x, y: nearest.y });

    // If it hit a wall boundary (not a mirror), terminate
    if (nearestMirrorId === -1) {
      break;
    }

    // Reflect
    dir = reflect(dir, nearestNormal);
    pos = { x: nearest.x, y: nearest.y };
    reflections++;
  }

  return { points, hitPlayer, reflections };
}

/**
 * Ray-segment intersection using parametric form.
 * Ray: P + t*D
 * Segment: A + u*(B-A), u in [0,1]
 */
function raySegmentIntersect(rayOrigin, rayDir, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;

  const denom = rayDir.x * dy - rayDir.y * dx;
  if (Math.abs(denom) < 1e-10) return null; // parallel

  const ox = x1 - rayOrigin.x;
  const oy = y1 - rayOrigin.y;

  const t = (ox * dy - oy * dx) / denom;
  const u = (ox * rayDir.y - oy * rayDir.x) / denom;

  if (t < 0 || u < 0 || u > 1) return null;

  const point = {
    x: rayOrigin.x + t * rayDir.x,
    y: rayOrigin.y + t * rayDir.y,
  };

  // Calculate outward normal of the segment
  let nx = -dy;
  let ny = dx;
  const len = Math.sqrt(nx * nx + ny * ny);
  nx /= len;
  ny /= len;

  // Ensure normal faces the ray origin
  if (nx * rayDir.x + ny * rayDir.y > 0) {
    nx = -nx;
    ny = -ny;
  }

  return { t, point, normal: { x: nx, y: ny } };
}

/**
 * Ray-circle intersection for player hitbox.
 */
function rayCircleIntersect(rayOrigin, rayDir, cx, cy, radius) {
  const ocx = rayOrigin.x - cx;
  const ocy = rayOrigin.y - cy;

  const a = rayDir.x * rayDir.x + rayDir.y * rayDir.y;
  const b = 2 * (ocx * rayDir.x + ocy * rayDir.y);
  const c = ocx * ocx + ocy * ocy - radius * radius;

  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return null;

  const sqrtDisc = Math.sqrt(discriminant);
  const t1 = (-b - sqrtDisc) / (2 * a);
  const t2 = (-b + sqrtDisc) / (2 * a);

  const t = t1 > 0 ? t1 : (t2 > 0 ? t2 : -1);
  if (t < 0) return null;

  return {
    t,
    point: {
      x: rayOrigin.x + t * rayDir.x,
      y: rayOrigin.y + t * rayDir.y,
    },
  };
}

/**
 * Vector reflection: r = v - 2(v·n)n
 */
function reflect(v, n) {
  const dot = v.x * n.x + v.y * n.y;
  return {
    x: v.x - 2 * dot * n.x,
    y: v.y - 2 * dot * n.y,
  };
}

/**
 * Screen boundary wall segments (top, bottom only — left/right are player zones).
 */
function getWallSegments() {
  return [
    // Top wall
    { x1: 0, y1: 0, x2: VIRTUAL_W, y2: 0 },
    // Bottom wall
    { x1: 0, y1: VIRTUAL_H, x2: VIRTUAL_W, y2: VIRTUAL_H },
    // Left wall
    { x1: 0, y1: 0, x2: 0, y2: VIRTUAL_H },
    // Right wall
    { x1: VIRTUAL_W, y1: 0, x2: VIRTUAL_W, y2: VIRTUAL_H },
  ];
}

/**
 * Build mirror segment data for laser casting.
 * @param {object} mirror - Mirror entity with position, angle, length
 * @returns {{ x1, y1, x2, y2, ownerId }}
 */
export function mirrorToSegment(mirror) {
  const halfLen = mirror.length / 2;
  const rad = (mirror.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x1: mirror.x - cos * halfLen,
    y1: mirror.y - sin * halfLen,
    x2: mirror.x + cos * halfLen,
    y2: mirror.y + sin * halfLen,
    ownerId: mirror.ownerId,
  };
}
