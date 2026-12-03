#include "projectile.h"
#include <math.h>

#define DEG_TO_RAD 0.0174532925199432957692
#define RAD_TO_DEG 57.2957795130823208768
#define EPSILON 1e-12

static double clean_zero(double val) {
    return (fabs(val) < EPSILON) ? 0.0 : val;
}

static LaunchParams sanitize_params(LaunchParams params) {
    if (params.v0 < 0.0) params.v0 = 0.0;
    if (params.angle_deg < 0.0) params.angle_deg = 0.0;
    if (params.angle_deg > 90.0) params.angle_deg = 90.0;
    if (params.h0 < 0.0) params.h0 = 0.0;
    if (params.g <= 0.0) params.g = 9.81;
    return params;
}

KinematicsResult compute_kinematics(LaunchParams params) {
    KinematicsResult res;
    params = sanitize_params(params);

    double rad = params.angle_deg * DEG_TO_RAD;
    res.vx = clean_zero(params.v0 * cos(rad));
    res.vy = clean_zero(params.v0 * sin(rad));

    double discriminant = res.vy * res.vy + 2.0 * params.g * params.h0;
    res.time_of_flight = (res.vy + sqrt(discriminant)) / params.g;
    res.range = clean_zero(res.vx * res.time_of_flight);

    res.time_to_apex = (res.vy > 0.0) ? (res.vy / params.g) : 0.0;
    res.max_height = params.h0 + (res.vy * res.vy) / (2.0 * params.g);

    res.vy_impact = clean_zero(res.vy - params.g * res.time_of_flight);
    res.impact_speed = sqrt(res.vx * res.vx + res.vy_impact * res.vy_impact);

    if (res.impact_speed > EPSILON) {
        res.impact_angle_deg = atan2(fabs(res.vy_impact), res.vx) * RAD_TO_DEG;
    } else {
        res.impact_angle_deg = 0.0;
    }

    return res;
}

TrajectoryPoint sample_trajectory(LaunchParams params, double t) {
    TrajectoryPoint pt;
    params = sanitize_params(params);

    if (t < 0.0) t = 0.0;

    double rad = params.angle_deg * DEG_TO_RAD;
    double vx = clean_zero(params.v0 * cos(rad));
    double vy = clean_zero(params.v0 * sin(rad));

    pt.t = t;
    pt.x = vx * t;
    pt.y = params.h0 + vy * t - 0.5 * params.g * t * t;
    if (pt.y < 0.0 && fabs(pt.y) < 1e-9) {
        pt.y = 0.0;
    }
    return pt;
}

int generate_trajectory(LaunchParams params, TrajectoryPoint *out_points, int num_samples) {
    if (!out_points || num_samples < 2) {
        return 0;
    }

    KinematicsResult res = compute_kinematics(params);
    double dt = res.time_of_flight / (double)(num_samples - 1);

    for (int i = 0; i < num_samples; ++i) {
        double t = (i == num_samples - 1) ? res.time_of_flight : (i * dt);
        out_points[i] = sample_trajectory(params, t);
    }

    return num_samples;
}
