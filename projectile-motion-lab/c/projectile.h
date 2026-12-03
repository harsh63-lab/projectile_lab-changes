#ifndef PROJECTILE_H
#define PROJECTILE_H

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
    double v0;        /* Initial launch speed (m/s) */
    double angle_deg; /* Launch angle above horizontal (degrees) */
    double h0;        /* Initial launch height (m) */
    double g;         /* Gravitational acceleration (m/s^2) */
} LaunchParams;

typedef struct {
    double vx;               /* Horizontal velocity component (m/s) */
    double vy;               /* Initial vertical velocity component (m/s) */
    double time_of_flight;   /* Total time in air until y = 0 (s) */
    double range;            /* Horizontal distance covered (m) */
    double max_height;       /* Peak vertical height above y = 0 (m) */
    double time_to_apex;     /* Time to reach maximum height (s) */
    double vy_impact;        /* Vertical velocity at landing (m/s) */
    double impact_speed;     /* Speed at impact (m/s) */
    double impact_angle_deg; /* Impact angle below horizontal (degrees) */
} KinematicsResult;

typedef struct {
    double t; /* Time (s) */
    double x; /* Horizontal position (m) */
    double y; /* Vertical position (m) */
} TrajectoryPoint;

/**
 * Compute ideal projectile kinematics under uniform gravity (no air drag).
 */
KinematicsResult compute_kinematics(LaunchParams params);

/**
 * Sample position (x, y) at time t under ideal projectile motion.
 */
TrajectoryPoint sample_trajectory(LaunchParams params, double t);

/**
 * Populate out_points with num_samples evenly spaced points from t = 0 to T.
 * Returns the number of points written, or 0 on invalid arguments.
 */
int generate_trajectory(LaunchParams params, TrajectoryPoint *out_points, int num_samples);

#ifdef __cplusplus
}
#endif

#endif /* PROJECTILE_H */
