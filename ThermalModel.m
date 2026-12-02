function [time, temperature_motor, temperature_esc, temperature_battery, ...
          T_max_motor, T_max_esc, T_max_battery, diagnostics] = ThermalModel(mission, T_ambient_C, params)
%THERMALMODEL Lumped-capacitance aircraft motor/ESC/battery thermal model.
%   Original use remains valid: ThermalModel(mission,ambientC).
%   Optional third input is a complete editable struct from ThermalModelDefaults.
%   First seven output arguments are unchanged for original .mlapp compatibility.
%   Eighth output contains airflow and heat-transfer histories.
%   Motor and ESC use a laminar flat-plate side-flow *approximation*.
%   This is not validated CFD; propwash is omitted.

    persistent bestPlaneCache
    if nargin < 3 || isempty(params)
        params = ThermalModelDefaults();
    end
    validateConfig(mission,T_ambient_C,params);
    switch mission
        case 2
            m = params.m2;
            performanceName = 'm2Results';
        case 3
            m = params.m3;
            performanceName = 'm3Results';
    end

    % Load recorded aircraft history only if necessary. Cache the MAT data.
    if strcmp(params.sim.speedSource,'Recorded')
        if isempty(bestPlaneCache)
            dataFile = fullfile(fileparts(mfilename('fullpath')),'V1_freeze (1).mat');
            if ~isfile(dataFile)
                error('ThermalModel:MissingData', ...
                    'Missing V1_freeze (1).mat in the ThermalModel.m folder.');
            end
            dat = load(dataFile,'bestPlane');
            bestPlaneCache = dat.bestPlane;
        end
        performance = bestPlaneCache{1,1}.(performanceName).performance;
        rawVelocity = max(0,double(performance.V(:)));
        if strcmp(params.sim.timeSource,'Recorded timestamps')
            rawTime = double(performance.t(:));
        else
            rawTime = (0:numel(rawVelocity)-1).' / params.sim.sampleRateHz;
        end
        [rawTime,idx] = unique(rawTime,'stable');
        rawVelocity = rawVelocity(idx);
        if numel(rawTime)<2 || any(diff(rawTime)<=0)
            error('ThermalModel:VelocityTime','Invalid airspeed history timestamps.');
        end
    else
        rawTime = [];
        rawVelocity = [];
    end

    if strcmp(params.sim.durationMode,'Auto')
        finalTime = m.takeoffDuration + m.cruiseDuration;
    else
        finalTime = params.sim.finalTime;
    end
    dt = params.sim.timeStep;
    time = 0:dt:finalTime;
    if time(end)<finalTime-1e-9
        time = [time finalTime]; %#ok<AGROW>
    end
    time = time(:).';

    if strcmp(params.sim.speedSource,'Recorded')
        % Outside the recorded interval, hold the nearest recorded speed.
        clipped = max(rawTime(1),min(time(:),rawTime(end)));
        velocity = interp1(rawTime,rawVelocity,clipped,'linear').';
        heldSeconds = max(0,finalTime-rawTime(end));
        sampledDt = median(diff(rawTime));
        rawDataEnd = rawTime(end);
    else
        velocity = params.sim.constantSpeed*ones(size(time));
        heldSeconds = 0;
        sampledDt = NaN;
        rawDataEnd = NaN;
    end
    velocity = max(0,velocity*params.sim.speedMultiplier);

    T0 = T_ambient_C+273.15;
    if strcmp(params.sim.coolingMode,'Velocity dependent')
        hMotor = externalH(velocity,params.motor.length,params.air);
        hEsc = externalH(velocity,params.esc.length,params.air);
    else
        hMotor = params.motor.constantH*ones(size(time));
        hEsc = params.esc.constantH*ones(size(time));
    end
    hBattery = params.battery.h*ones(size(time));

    % Input electrical power VI; ESC dissipates (1-eta_ESC)*VI.
    % Motor receives eta_ESC*VI and dissipates (1-eta_motor) of its input.
    pTakeoff = m.voltageTakeoff*m.currentTakeoff;
    pCruise = m.voltageCruise*m.currentCruise;
    qMotorTakeoff = (1-m.motorEfficiency)*params.esc.efficiency*pTakeoff;
    qMotorCruise = (1-m.motorEfficiency)*params.esc.efficiency*pCruise;
    qEscTakeoff = (1-params.esc.efficiency)*pTakeoff;
    qEscCruise = (1-params.esc.efficiency)*pCruise;
    qBatteryTakeoff = params.battery.resistanceTakeoff*m.currentTakeoff^2;
    qBatteryCruise = params.battery.resistanceCruise*m.currentCruise^2;

    isTakeoff = time < m.takeoffDuration;
    qMotor = qMotorCruise + (qMotorTakeoff-qMotorCruise)*double(isTakeoff);
    qEsc = qEscCruise + (qEscTakeoff-qEscCruise)*double(isTakeoff);
    qBattery = qBatteryCruise + (qBatteryTakeoff-qBatteryCruise)*double(isTakeoff);

    motorK = integrateTemperature(time,T0,params.motor.mass,params.motor.cp, ...
        params.motor.area,hMotor,qMotor);
    escK = integrateTemperature(time,T0,params.esc.mass,params.esc.cp, ...
        params.esc.area,hEsc,qEsc);
    batteryK = integrateTemperature(time,T0,params.battery.mass,params.battery.cp, ...
        params.battery.area,hBattery,qBattery);

    temperature_motor = motorK-273.15;
    temperature_esc = escK-273.15;
    temperature_battery = batteryK-273.15;
    T_max_motor = max(temperature_motor);
    T_max_esc = max(temperature_esc);
    T_max_battery = max(temperature_battery);

    if nargout>7
        diagnostics = struct('mission',mission,'velocity',velocity,...
            'hMotor',hMotor,'hEsc',hEsc,'hBattery',hBattery,...
            'qGenMotor',qMotor,'qGenEsc',qEsc,'qGenBattery',qBattery,...
            'qConvMotor',hMotor.*params.motor.area.*(motorK-T0),...
            'qConvEsc',hEsc.*params.esc.area.*(escK-T0),...
            'qConvBattery',hBattery.*params.battery.area.*(batteryK-T0),...
            'airDistance',cumtrapz(time,velocity),...
            'takeoffDuration',m.takeoffDuration,'finalTime',finalTime,...
            'rawDataEnd',rawDataEnd,'velocityHeldSeconds',heldSeconds,...
            'dataSampleDt',sampledDt,'ambientC',T_ambient_C);
    end
end

function T=integrateTemperature(t,T0,m,cp,A,h,q)
    T=zeros(size(t));
    T(1)=T0;
    for j=1:numel(t)-1
        qConv=h(j)*A*(T(j)-T0);
        T(j+1)=T(j)+(t(j+1)-t(j))*(q(j)-qConv)/(m*cp);
    end
end

function h=externalH(V,L,air)
    Re=air.rho*max(0,V)*L/air.mu;
    Nu=0.664*sqrt(Re)*air.Pr^(1/3);
    h=Nu*air.k/L;
end

function validateConfig(mission,ambient,p)
    if ~isscalar(mission) || ~ismember(mission,[2 3])
        error('ThermalModel:Mission','Mission must be 2 or 3.');
    end
    if ~isscalar(ambient) || ~isfinite(ambient)
        error('ThermalModel:Ambient','Ambient temperature must be finite.');
    end
    positive = {'air.rho','air.mu','air.Pr','air.k',...
        'motor.mass','motor.cp','motor.area','motor.length',...
        'esc.mass','esc.cp','esc.area','esc.length',...
        'battery.mass','battery.cp','battery.area','sim.timeStep','sim.sampleRateHz'};
    nonnegative = {'motor.constantH','esc.constantH','battery.h',...
        'battery.resistanceTakeoff','battery.resistanceCruise',...
        'sim.finalTime','sim.speedMultiplier','sim.constantSpeed'};
    for k=1:numel(positive)
        parts=strsplit(positive{k},'.');
        v=p.(parts{1}).(parts{2});
        if ~isnumeric(v) || ~isscalar(v) || ~isfinite(v) || v<=0
            error('ThermalModel:Parameter','%s must be greater than zero.',positive{k});
        end
    end
    for k=1:numel(nonnegative)
        parts=strsplit(nonnegative{k},'.');
        v=p.(parts{1}).(parts{2});
        if ~isnumeric(v) || ~isscalar(v) || ~isfinite(v) || v<0
            error('ThermalModel:Parameter','%s must be nonnegative.',nonnegative{k});
        end
    end
    if p.sim.timeStep>10
        error('ThermalModel:TimeStep','Time step is too large; enter 10 s or less.');
    end
    for m={'m2','m3'}
        s=p.(m{1});
        for f={'voltageTakeoff','voltageCruise','currentTakeoff','currentCruise',...
                'takeoffDuration','cruiseDuration'}
            v=s.(f{1});
            if ~isnumeric(v) || ~isscalar(v) || ~isfinite(v) || v<0
                error('ThermalModel:Parameter','%s.%s must be nonnegative.',m{1},f{1});
            end
        end
        if s.motorEfficiency<0 || s.motorEfficiency>1 || ~isfinite(s.motorEfficiency)
            error('ThermalModel:Efficiency','Motor efficiency must be between 0 and 1.');
        end
    end
    if p.esc.efficiency<0 || p.esc.efficiency>1 || ~isfinite(p.esc.efficiency)
        error('ThermalModel:Efficiency','ESC efficiency must be between 0 and 1.');
    end
    if strcmp(p.sim.durationMode,'Auto')
        duration=p.(sprintf('m%d',mission)).takeoffDuration+...
            p.(sprintf('m%d',mission)).cruiseDuration;
    else
        duration=p.sim.finalTime;
    end
    if duration<=0 || duration/p.sim.timeStep>3e5
        error('ThermalModel:Duration','Duration must be positive and have at most 300,000 steps.');
    end
end
