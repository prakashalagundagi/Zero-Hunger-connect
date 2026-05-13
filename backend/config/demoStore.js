/**
 * Shared in-memory store for demo mode (when MongoDB is unavailable).
 * Both authController and auth middleware import from here so they
 * operate on the same Map instance.
 */

// key: email (lowercase)  →  value: user object
const demoUsers = new Map();

module.exports = { demoUsers };
