function p = ThermalModelDefaults()
%THERMALMODELDEFAULTS Editable aircraft thermal model defaults.
% Each entry is a user-adjustable input in ADT_Thermal_Dashboard.
% Units: SI unless otherwise specified. Temperature on the dashboard is C.

    p.m2.voltageTakeoff = 33.6;
    p.m2.voltageCruise = 33.6;
    p.m2.currentTakeoff = 45.71;
    p.m2.currentCruise = 25.26;
    p.m2.motorEfficiency = 0.94;
    p.m2.takeoffDuration = 7.95;
    p.m2.cruiseDuration = 294.6;

    p.m3.voltageTakeoff = 29.4;
    p.m3.voltageCruise = 29.4;
    p.m3.currentTakeoff = 32.55;
    p.m3.currentCruise = 29.62;
    p.m3.motorEfficiency = 0.92;
    p.m3.takeoffDuration = 6.65;
    p.m3.cruiseDuration = 214.8;

    p.air.rho = 1.18;             % kg/m^3
    p.air.mu = 1.85e-5;           % Pa*s
    p.air.Pr = 0.71;             % dimensionless
    p.air.k = 0.026;             % W/(m*K)

    p.motor.mass = 0.595;        % kg
    p.motor.cp = 600;            % J/(kg*K)
    p.motor.area = 0.0183;       % m^2
    p.motor.length = 0.067;      % m
    p.motor.constantH = 75;      % W/(m^2*K), used in constant cooling mode

    p.esc.efficiency = 0.98;
    p.esc.mass = 0.150;          % kg
    p.esc.cp = 700;              % J/(kg*K)
    p.esc.area = 0.0065;        % m^2
    p.esc.length = 0.071;        % m
    p.esc.constantH = 75;        % W/(m^2*K), used in constant cooling mode

    p.battery.mass = 1.040;      % kg
    p.battery.cp = 1000;         % J/(kg*K)
    p.battery.area = 0.04236;    % m^2
    p.battery.h = 5;             % W/(m^2*K), assumed internal natural convection
    p.battery.resistanceTakeoff = 0.024; % ohm
    p.battery.resistanceCruise = 0.024;  % ohm

    p.sim.timeStep = 0.1;              % s, Euler integration
    p.sim.durationMode = 'Auto';       % 'Auto' or 'Custom'
    p.sim.finalTime = 303;            % s, used in Custom mode
    p.sim.coolingMode = 'Velocity dependent'; % or 'Constant h'
    p.sim.speedSource = 'Recorded';    % 'Recorded' or 'Constant speed'
    p.sim.speedMultiplier = 1;        % recorded/constant speed multiplier
    p.sim.constantSpeed = 24.9;       % m/s, used in Constant speed mode
    p.sim.timeSource = 'Recorded timestamps'; % or 'Uniform samples'
    p.sim.sampleRateHz = 20;          % used only in Uniform samples mode
end
