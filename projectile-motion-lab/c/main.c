#include "projectile.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static void print_usage(const char *prog) {
    printf("Usage: %s [--v0 SPEED] [--angle DEG] [--h0 HEIGHT] [--g GRAVITY] [--json | --csv]\n", prog);
    printf("Defaults: --v0 30.0 --angle 45.0 --h0 0.0 --g 9.81\n");
}

static void print_worked_solution(LaunchParams p, KinematicsResult r) {
    printf("=== Projectile Motion Lab (Ideal Kinematics) ===\n");
    printf("1. Given:\n");
    printf("   v0 = %.1f m/s, theta = %.1f deg, h0 = %.1f m, g = %.2f m/s^2\n\n",
           p.v0, p.angle_deg, p.h0, p.g);

    printf("2. Resolve launch velocity:\n");
    printf("   vx = %.1f cos(%.1f deg) = %.3f m/s\n", p.v0, p.angle_deg, r.vx);
    printf("   vy = %.1f sin(%.1f deg) = %.3f m/s\n\n", p.v0, p.angle_deg, r.vy);

    printf("3. Time of flight:\n");
    printf("   T = (vy + sqrt(vy^2 + 2*g*h0)) / g = %.3f s (%.2f s)\n\n",
           r.time_of_flight, r.time_of_flight);

    printf("4. Horizontal range:\n");
    printf("   R = vx * T = %.3f * %.3f = %.2f m\n\n",
           r.vx, r.time_of_flight, r.range);

    printf("5. Maximum height:\n");
    printf("   H = h0 + vy^2 / (2*g) = %.2f m (reached at t = %.3f s)\n\n",
           r.max_height, r.time_to_apex);

    printf("6. Impact:\n");
    printf("   vy_impact = %.3f m/s, speed = %.2f m/s at %.1f deg below horizontal\n",
           r.vy_impact, r.impact_speed, r.impact_angle_deg);
}

static void print_json(LaunchParams p, KinematicsResult r) {
    printf("{\n");
    printf("  \"inputs\": {\"v0\": %.4f, \"angle_deg\": %.4f, \"h0\": %.4f, \"g\": %.4f},\n",
           p.v0, p.angle_deg, p.h0, p.g);
    printf("  \"results\": {\n");
    printf("    \"vx\": %.6f,\n", r.vx);
    printf("    \"vy\": %.6f,\n", r.vy);
    printf("    \"time_of_flight\": %.6f,\n", r.time_of_flight);
    printf("    \"range\": %.6f,\n", r.range);
    printf("    \"max_height\": %.6f,\n", r.max_height);
    printf("    \"time_to_apex\": %.6f,\n", r.time_to_apex);
    printf("    \"vy_impact\": %.6f,\n", r.vy_impact);
    printf("    \"impact_speed\": %.6f,\n", r.impact_speed);
    printf("    \"impact_angle_deg\": %.6f\n", r.impact_angle_deg);
    printf("  }\n");
    printf("}\n");
}

static void print_csv(LaunchParams p, int samples) {
    TrajectoryPoint *pts = (TrajectoryPoint *)malloc((size_t)samples * sizeof(TrajectoryPoint));
    if (!pts) {
        fprintf(stderr, "Memory allocation failed.\n");
        return;
    }

    int count = generate_trajectory(p, pts, samples);
    printf("t_s,x_m,y_m\n");
    for (int i = 0; i < count; ++i) {
        printf("%.4f,%.4f,%.4f\n", pts[i].t, pts[i].x, pts[i].y);
    }
    free(pts);
}

int main(int argc, char *argv[]) {
    LaunchParams params = {30.0, 45.0, 0.0, 9.81};
    int json_mode = 0;
    int csv_mode = 0;

    for (int i = 1; i < argc; ++i) {
        if (strcmp(argv[i], "--help") == 0 || strcmp(argv[i], "-h") == 0) {
            print_usage(argv[0]);
            return 0;
        } else if (strcmp(argv[i], "--v0") == 0 && i + 1 < argc) {
            params.v0 = atof(argv[++i]);
        } else if (strcmp(argv[i], "--angle") == 0 && i + 1 < argc) {
            params.angle_deg = atof(argv[++i]);
        } else if (strcmp(argv[i], "--h0") == 0 && i + 1 < argc) {
            params.h0 = atof(argv[++i]);
        } else if (strcmp(argv[i], "--g") == 0 && i + 1 < argc) {
            params.g = atof(argv[++i]);
        } else if (strcmp(argv[i], "--json") == 0) {
            json_mode = 1;
        } else if (strcmp(argv[i], "--csv") == 0) {
            csv_mode = 1;
        }
    }

    KinematicsResult res = compute_kinematics(params);

    if (json_mode) {
        print_json(params, res);
    } else if (csv_mode) {
        print_csv(params, 25);
    } else {
        print_worked_solution(params, res);
    }

    return 0;
}
