classdef ADT_Thermal_Dashboard < handle
%ADT_THERMAL_DASHBOARD Two-page interactive aircraft thermal simulation.
% Launch in MATLAB from the folder containing ThermalModel.m:
%     ADT_Thermal_Dashboard
%
% Main dashboard: live and max temperatures, flight comparison, arrows,
% and time-controlled playback. Parameters page: independently editable M2
% and M3 operating conditions plus shared thermal and air properties.
% Airflow arrows are illustrative, not CFD calculations.

    properties (Access = private)
        UIFigure
        TabGroup
        DashboardTab
        ParameterTab
        MissionDropDown
        AmbientField
        RunButton
        PlayButton
        ResetButton
        SpeedSlider
        SpeedSliderLabel
        TimeSlider
        PlaybackTimeLabel
        PhaseLabel
        DirtyLabel

        TempAxes
        ComparisonAxes
        MotorAxes
        ESCAxes
        BatteryAxes
        CursorLine
        TempPointHandles
        MotorSurface
        MotorCap
        ESCSurface
        BatterySurface
        MotorArrows
        ESCArrows

        SpeedValue
        MotorValue
        ESCValue
        BatteryValue
        MotorMaxValue
        ESCMaxValue
        BatteryMaxValue
        HMotorValue
        HESCValue
        QMotorValue
        QESCValue
        ComparisonNote
        BatteryHNote

        ParameterMissionDropDown
        ParamControls
        ParamModes
        ParamHint
        Config

        Result2 = []
        Result3 = []
        Current = []
        Mission = 2
        IsPlaying = false
        PlaybackTimer = []
        PlaybackClock = []
        PlaybackStartTime = 0
        PlaybackSpeed = 2
        MaxColorTemp = 65

        BG = [0.055 0.078 0.115]
        PanelColor = [0.087 0.118 0.164]
        StageColor = [0.072 0.102 0.150]
        TextColor = [0.93 0.96 1.00]
        MutedColor = [0.58 0.66 0.76]
        Cyan = [0.25 0.83 0.93]
        Blue = [0.30 0.63 1.00]
        Orange = [1.00 0.66 0.29]
        Green = [0.48 0.84 0.64]
    end

    methods (Access = public)
        function app = ADT_Thermal_Dashboard()
            app.Config = ThermalModelDefaults();
            app.ParamControls = containers.Map('KeyType','char','ValueType','any');
            app.ParamModes = containers.Map('KeyType','char','ValueType','any');
            app.buildUI();
            app.drawComponents();
            app.PlaybackTimer = timer('ExecutionMode','fixedSpacing', ...
                'Period',0.05,'BusyMode','drop', ...
                'TimerFcn',@(~,~)app.playbackTick());
            app.runSimulation();
            app.UIFigure.Visible = 'on';
            if nargout==0
                app.UIFigure.UserData = app;
            end
        end

        function delete(app)
            app.IsPlaying = false;
            if ~isempty(app.PlaybackTimer)
                try
                    if isvalid(app.PlaybackTimer)
                        stop(app.PlaybackTimer);
                        delete(app.PlaybackTimer);
                    end
                catch
                end
                app.PlaybackTimer = [];
            end
            if ~isempty(app.UIFigure) && isgraphics(app.UIFigure)
                delete(app.UIFigure);
            end
        end
    end

    methods (Access = private)
        function panel = makePanel(~,parent,pos,color)
            panel=uipanel(parent,'Position',pos, ...
                'BorderType','none','BackgroundColor',color);
        end

        function label = makeLabel(~,parent,content,pos,size,color,weight)
            if nargin<7
                weight='normal';
            end
            label=uilabel(parent,'Text',content,'Position',pos, ...
                'FontName','Arial','FontSize',size, ...
                'FontColor',color,'FontWeight',weight);
        end

        function configureAxes(app,ax,is3d)
            ax.Color=app.StageColor;
            ax.XColor=app.MutedColor;
            ax.YColor=app.MutedColor;
            ax.GridColor=[0.25 0.33 0.42];
            ax.FontSize=12;
            ax.Box='off';
            if is3d
                ax.ZColor=app.MutedColor;
                axis(ax,'off');
                axis(ax,'equal');
            else
                grid(ax,'on');
            end
        end

        function [valueLabel,maxLabel]=makeMetric(app,pos,name,initial,accent,hasMax)
            panel=app.makePanel(app.DashboardTab,pos,app.PanelColor);
            app.makePanel(panel,[0 pos(4)-5 pos(3) 5],accent);
            app.makeLabel(panel,name,[16 57 pos(3)-30 17],10,app.MutedColor,'bold');
            valueLabel=app.makeLabel(panel,initial,[16 10 212 43],26,app.TextColor,'bold');
            maxLabel=[];
            if hasMax
                maxLabel=app.makeLabel(panel,'MAX  --',[221 15 pos(3)-234 27], ...
                    11,accent,'bold');
                maxLabel.HorizontalAlignment='right';
            end
        end

        function buildUI(app)
            app.UIFigure=uifigure('Visible','off', ...
                'Name','ADT  |  Propulsion Thermal Analysis', ...
                'Position',[45 35 1530 900],'Color',app.BG);
            app.UIFigure.CloseRequestFcn=@(~,~)delete(app);
            app.TabGroup=uitabgroup(app.UIFigure,'Position',[0 0 1530 900]);
            app.DashboardTab=uitab(app.TabGroup,'Title','SIMULATION DASHBOARD', ...
                'BackgroundColor',app.BG);
            app.ParameterTab=uitab(app.TabGroup,'Title','MODEL PARAMETERS', ...
                'BackgroundColor',app.BG);
            app.buildDashboard();
            app.buildParameters();
        end

        function buildDashboard(app)
            root=app.DashboardTab;
            header=app.makePanel(root,[18 786 1494 69],app.PanelColor);
            app.makePanel(header,[0 0 6 69],app.Cyan);
            app.makeLabel(header,'ADT  /  PROPULSION THERMAL LAB', ...
                [24 30 680 31],22,app.TextColor,'bold');
            app.makeLabel(header,'Transient thermal response  |  M2 / M3  |  Forced convection model', ...
                [25 9 700 19],11,app.MutedColor);
            app.makeLabel(header,'MISSION',[820 40 92 16],10,app.MutedColor,'bold');
            app.MissionDropDown=uidropdown(header,'Items',{'2','3'},'Value','2', ...
                'Position',[820 11 106 30], ...
                'BackgroundColor',app.StageColor,'FontColor',app.TextColor);
            app.makeLabel(header,'AMBIENT (C)',[943 40 134 16],10,app.MutedColor,'bold');
            app.AmbientField=uieditfield(header,'numeric','Value',25, ...
                'Position',[943 11 137 30], ...
                'BackgroundColor',app.StageColor,'FontColor',app.TextColor, ...
                'Limits',[-50 100]);
            app.RunButton=uibutton(header,'push','Text','RUN SIMULATION', ...
                'Position',[1111 11 350 39], ...
                'BackgroundColor',app.Cyan,'FontColor',[0.03 0.08 0.12], ...
                'FontSize',13,'FontWeight','bold', ...
                'ButtonPushedFcn',@(~,~)app.runSimulation());

            [app.SpeedValue,~]=app.makeMetric([18 697 364 77], ...
                'AIRCRAFT AIRSPEED','0.0 m/s',app.Cyan,false);
            [app.MotorValue,app.MotorMaxValue]=app.makeMetric([394 697 364 77], ...
                'MOTOR  /  CURRENT TEMP','25.0 C',app.Blue,true);
            [app.ESCValue,app.ESCMaxValue]=app.makeMetric([770 697 364 77], ...
                'ESC  /  CURRENT TEMP','25.0 C',app.Orange,true);
            [app.BatteryValue,app.BatteryMaxValue]=app.makeMetric([1146 697 366 77], ...
                'BATTERY  /  CURRENT TEMP','25.0 C',app.Green,true);

            stage=app.makePanel(root,[18 390 550 295],app.PanelColor);
            app.makeLabel(stage,'COMPONENT THERMAL VISUALIZATION', ...
                [20 264 510 24],15,app.TextColor,'bold');
            app.makeLabel(stage,'Fixed geometry  /  Animated airflow arrows', ...
                [20 243 510 17],11,app.MutedColor);
            app.MotorAxes=uiaxes(stage,'Position',[16 15 300 225]);
            app.ESCAxes=uiaxes(stage,'Position',[313 135 221 107]);
            app.BatteryAxes=uiaxes(stage,'Position',[313 20 221 105]);
            app.configureAxes(app.MotorAxes,true);
            app.configureAxes(app.ESCAxes,true);
            app.configureAxes(app.BatteryAxes,true);

            phys=app.makePanel(root,[18 136 550 242],app.PanelColor);
            app.makeLabel(phys,'LIVE CONVECTIVE HEAT TRANSFER', ...
                [20 208 510 26],16,app.TextColor,'bold');
            app.PhaseLabel=app.makeLabel(phys,'TAKEOFF  |  t = 0.0 s', ...
                [20 184 480 18],11,app.Cyan,'bold');
            app.makeLabel(phys,'MOTOR  h',[22 143 240 18],11,app.MutedColor);
            app.makeLabel(phys,'ESC  h',[293 143 230 18],11,app.MutedColor);
            app.HMotorValue=app.makeLabel(phys,'0.0 W/(m^2 K)', ...
                [22 113 250 31],19,app.TextColor,'bold');
            app.HESCValue=app.makeLabel(phys,'0.0 W/(m^2 K)', ...
                [293 113 252 31],19,app.TextColor,'bold');
            app.makePanel(phys,[20 98 510 1],[0.20 0.28 0.35]);
            app.makeLabel(phys,'MOTOR CONVECTION LOSS',[22 68 242 17], ...
                10,app.MutedColor,'bold');
            app.makeLabel(phys,'ESC CONVECTION LOSS',[293 68 242 17], ...
                10,app.MutedColor,'bold');
            app.QMotorValue=app.makeLabel(phys,'0.0 W',[22 35 245 31], ...
                21,app.TextColor,'bold');
            app.QESCValue=app.makeLabel(phys,'0.0 W',[293 35 245 31], ...
                21,app.TextColor,'bold');
            app.BatteryHNote=app.makeLabel(phys,'Battery h: 5 W/(m^2 K) (assumed)', ...
                [22 8 500 17],10,app.MutedColor);

            therm=app.makePanel(root,[580 390 932 295],app.PanelColor);
            app.makeLabel(therm,'COMPONENT TEMPERATURE vs. FLIGHT TIME', ...
                [21 256 745 30],18,app.TextColor,'bold');
            app.makeLabel(therm,'Selected mission', ...
                [752 257 157 23],11,app.MutedColor);
            app.TempAxes=uiaxes(therm,'Position',[30 35 870 213]);
            app.configureAxes(app.TempAxes,false);
            xlabel(app.TempAxes,'Flight time (s)');
            ylabel(app.TempAxes,'Temperature (C)');

            comp=app.makePanel(root,[580 136 932 242],app.PanelColor);
            app.makeLabel(comp,'MISSION 2 vs. MISSION 3  |  THERMAL COMPARISON', ...
                [21 208 730 28],17,app.TextColor,'bold');
            app.ComparisonNote=app.makeLabel(comp,'Solid M2 / Dashed M3', ...
                [735 211 184 21],10,app.MutedColor);
            app.ComparisonAxes=uiaxes(comp,'Position',[30 25 870 175]);
            app.configureAxes(app.ComparisonAxes,false);
            xlabel(app.ComparisonAxes,'Flight time (s)');
            ylabel(app.ComparisonAxes,'Temperature (C)');

            bar=app.makePanel(root,[18 19 1494 105],app.PanelColor);
            app.PlayButton=uibutton(bar,'push','Text','PLAY', ...
                'Position',[20 33 94 42], ...
                'BackgroundColor',app.Cyan,'FontColor',[0.03 0.08 0.12], ...
                'FontWeight','bold','ButtonPushedFcn',@(~,~)app.togglePlay());
            app.ResetButton=uibutton(bar,'push','Text','RESET', ...
                'Position',[122 33 94 42],'FontWeight','bold', ...
                'BackgroundColor',app.StageColor,'FontColor',app.TextColor, ...
                'ButtonPushedFcn',@(~,~)app.resetPlayback());
            app.PlaybackTimeLabel=app.makeLabel(bar,'000.0 / 000.0 s', ...
                [230 40 196 24],13,app.TextColor,'bold');
            app.TimeSlider=uislider(bar,'Limits',[0 303], ...
                'MajorTicks',0:60:300,'Position',[445 46 776 3],'Value',0);
            app.TimeSlider.ValueChangingFcn=@(~,evt)app.scrub(evt.Value);
            app.TimeSlider.ValueChangedFcn=@(~,~)app.scrub(app.TimeSlider.Value);
            app.SpeedSliderLabel=app.makeLabel(bar,'ANIMATION SPEED  2.0x', ...
                [1252 72 226 21],11,app.TextColor,'bold');
            app.SpeedSlider=uislider(bar,'Limits',[0.25 8], 'Value',2, ...
                'MajorTicks',[0.25 1 2 4 6 8], ...
                'MajorTickLabels',{'0.25x','1x','2x','4x','6x','8x'}, ...
                'Position',[1263 49 197 3]);
            app.SpeedSlider.ValueChangingFcn=@(~,evt)app.speedChanging(evt.Value);
            app.SpeedSlider.ValueChangedFcn=@(~,~)app.speedChanging(app.SpeedSlider.Value);
        end

        function buildParameters(app)
            root=app.ParameterTab;
            top=app.makePanel(root,[18 792 1494 64],app.PanelColor);
            app.makePanel(top,[0 0 6 64],app.Cyan);
            app.makeLabel(top,'MODEL PARAMETERS  /  INPUT WORKSPACE', ...
                [24 30 660 29],20,app.TextColor,'bold');
            app.ParamHint=app.makeLabel(top,'Edit parameters, then Apply & Run. M2/M3 settings are independent.', ...
                [25 9 761 18],10,app.MutedColor);
            app.makeLabel(top,'EDIT MISSION',[805 40 122 15],10,app.MutedColor,'bold');
            app.ParameterMissionDropDown=uidropdown(top,'Items',{'2','3'}, ...
                'Value','2','Position',[810 10 85 30], ...
                'BackgroundColor',app.StageColor,'FontColor',app.TextColor, ...
                'ValueChangedFcn',@(~,~)app.switchParameterMission());
            uibutton(top,'push','Text','RESET ALL DEFAULTS', ...
                'Position',[912 10 185 36], ...
                'BackgroundColor',app.StageColor,'FontColor',app.TextColor, ...
                'ButtonPushedFcn',@(~,~)app.resetParameters());
            uibutton(top,'push','Text','APPLY & RUN', ...
                'Position',[1110 10 352 38], ...
                'BackgroundColor',app.Cyan,'FontColor',[0.03 0.08 0.12], ...
                'FontSize',13,'FontWeight','bold', ...
                'ButtonPushedFcn',@(~,~)app.runFromParameters());

            % Two columns, grouped like the input sections in ThermalModel.m.
            app.addSection(root,[18 505 722 274],'MISSION-SPECIFIC OPERATING CONDITIONS',{
                'mission.voltageTakeoff','Takeoff voltage','V';
                'mission.voltageCruise','Cruise voltage','V';
                'mission.currentTakeoff','Takeoff current','A';
                'mission.currentCruise','Cruise current','A';
                'mission.motorEfficiency','Motor efficiency','0 to 1';
                'mission.takeoffDuration','Takeoff duration','s';
                'mission.cruiseDuration','Cruise duration','s'});
            app.addSection(root,[18 340 722 153],'MOTOR',{
                'motor.mass','Mass','kg';
                'motor.cp','Specific heat capacity','J/(kg K)';
                'motor.area','Heat-transfer area','m^2';
                'motor.length','Flow length','m'});
            app.addSection(root,[18 130 722 198],'ESC',{
                'esc.efficiency','Efficiency','0 to 1';
                'esc.mass','Mass','kg';
                'esc.cp','Specific heat capacity','J/(kg K)';
                'esc.area','Heat-transfer area','m^2';
                'esc.length','Flow length','m';
                'esc.constantH','Constant-h override','W/(m^2 K)'});
            app.addSection(root,[758 623 754 156],'AIR PROPERTIES',{
                'air.rho','Density','kg/m^3';
                'air.mu','Dynamic viscosity','Pa s';
                'air.Pr','Prandtl number','';
                'air.k','Thermal conductivity','W/(m K)'});
            app.addSection(root,[758 411 754 200],'BATTERY',{
                'battery.mass','Mass','kg';
                'battery.cp','Specific heat capacity','J/(kg K)';
                'battery.area','Heat-transfer area','m^2';
                'battery.h','Assumed convection coefficient','W/(m^2 K)';
                'battery.resistanceTakeoff','Takeoff internal resistance','ohm';
                'battery.resistanceCruise','Cruise internal resistance','ohm'});
            app.addSection(root,[758 245 754 154],'AIRFLOW INPUTS',{
                'sim.speedMultiplier','Airspeed multiplier','x';
                'sim.constantSpeed','Constant airspeed','m/s';
                'sim.sampleRateHz','Uniform data sampling rate','Hz';
                'motor.constantH','Motor constant-h override','W/(m^2 K)'});

            modes=app.makePanel(root,[758 132 754 101],app.PanelColor);
            app.makeLabel(modes,'MODEL OPTIONS', ...
                [18 72 650 25],15,app.TextColor,'bold');
            app.addMode(modes,'sim.coolingMode','COOLING MODEL', ...
                {'Velocity dependent','Constant h'},[18 21 178 31]);
            app.addMode(modes,'sim.speedSource','AIR SPEED SOURCE', ...
                {'Recorded','Constant speed'},[202 21 178 31]);
            app.addMode(modes,'sim.timeSource','RECORDED TIME BASE', ...
                {'Recorded timestamps','Uniform samples'},[386 21 178 31]);
            app.addMode(modes,'sim.durationMode','DURATION', ...
                {'Auto','Custom'},[570 21 166 31]);
            app.addSection(root,[758 20 754 100],'NUMERICAL SETTINGS',{
                'sim.timeStep','Euler time step','s';
                'sim.finalTime','Custom flight duration','s'});
            app.makeLabel(root,...
                'Note: Constant-h values apply only when Cooling Model = Constant h. Uniform sampling rate applies only when the uniform time base is chosen.', ...
                [22 82 716 30],9,app.MutedColor);
        end

        function addSection(app,parent,pos,name,fields)
            box=app.makePanel(parent,pos,app.PanelColor);
            app.makeLabel(box,name,[18 pos(4)-36 pos(3)-36 28], ...
                15,app.TextColor,'bold');
            cellW=(pos(3)-48)/2;
            for k=1:size(fields,1)
                column=mod(k-1,2);
                row=floor((k-1)/2);
                x=18+column*(cellW+12);
                y=pos(4)-90-row*50;
                labelText=fields{k,2};
                if ~isempty(fields{k,3})
                    labelText=[labelText '  (' fields{k,3} ')'];
                end
                app.makeLabel(box,labelText,[x y+26 cellW 17], ...
                    10,app.MutedColor,'normal');
                key=fields{k,1};
                ctrl=uieditfield(box,'numeric', ...
                    'Position',[x y cellW-4 28], ...
                    'Value',app.paramValue(key), ...
                    'BackgroundColor',app.StageColor, ...
                    'FontColor',app.TextColor, ...
                    'ValueChangedFcn',@(src,~)app.parameterChanged(key,src.Value));
                app.ParamControls(key)=ctrl;
            end
        end

        function addMode(app,parent,key,name,items,pos)
            app.makeLabel(parent,name,[pos(1) pos(2)+37 pos(3) 17], ...
                9,app.MutedColor,'bold');
            ctrl=uidropdown(parent,'Items',items, ...
                'Value',app.paramValue(key),'Position',pos, ...
                'BackgroundColor',app.StageColor,'FontColor',app.TextColor, ...
                'ValueChangedFcn',@(src,~)app.parameterChanged(key,src.Value));
            app.ParamModes(key)=ctrl;
        end

        function v=paramValue(app,key)
            parts=strsplit(key,'.');
            category=parts{1};
            if strcmp(category,'mission')
                category=['m' app.ParameterMissionDropDown.Value];
            end
            v=app.Config.(category).(parts{2});
        end

        function parameterChanged(app,key,value)
            parts=strsplit(key,'.');
            category=parts{1};
            if strcmp(category,'mission')
                category=['m' app.ParameterMissionDropDown.Value];
            end
            app.Config.(category).(parts{2})=value;
            app.ParamHint.Text='Inputs changed. Select APPLY & RUN to recalculate both missions.';
            app.ParamHint.FontColor=app.Orange;
        end

        function switchParameterMission(app)
            keys=keys(app.ParamControls);
            for k=1:numel(keys)
                if strncmp(keys{k},'mission.',8)
                    ctrl=app.ParamControls(keys{k});
                    ctrl.Value=app.paramValue(keys{k});
                end
            end
        end

        function resetParameters(app)
            app.Config=ThermalModelDefaults();
            numericKeys=keys(app.ParamControls);
            for k=1:numel(numericKeys)
                ctrl=app.ParamControls(numericKeys{k});
                ctrl.Value=app.paramValue(numericKeys{k});
            end
            modeKeys=keys(app.ParamModes);
            for k=1:numel(modeKeys)
                ctrl=app.ParamModes(modeKeys{k});
                ctrl.Value=app.paramValue(modeKeys{k});
            end
            app.AmbientField.Value=25;
            app.ParamHint.Text='All input defaults restored. Select APPLY & RUN.';
            app.ParamHint.FontColor=app.Cyan;
        end

        function runFromParameters(app)
            app.MissionDropDown.Value=app.ParameterMissionDropDown.Value;
            ok=app.runSimulation();
            if ok
                app.TabGroup.SelectedTab=app.DashboardTab;
            end
        end

        function drawComponents(app)
            % Static motor geometry. Only quiver arrow positions will move.
            ax=app.MotorAxes;
            hold(ax,'on');
            [X,Y,Z]=cylinder(28,40);
            app.MotorSurface=surf(ax,X,Y,67*Z, ...
                'FaceColor',app.Blue,'EdgeColor','none','FaceAlpha',0.97);
            [Xs,Ys,Zs]=cylinder(5,22);
            surf(ax,Xs,Ys,-30+30*Zs, ...
                'FaceColor',[0.73 0.78 0.84],'EdgeColor','none');
            theta=linspace(0,2*pi,50);
            app.MotorCap=fill3(ax,28*cos(theta),28*sin(theta), ...
                zeros(size(theta)),app.Blue,'EdgeColor','none');
            angle=mod(0:11,4)*(pi/2)+pi/4;
            axX=37*cos(angle); axY=37*sin(angle);
            axZ=-48+floor((0:11)/4)*46;
            app.MotorArrows=quiver3(ax,axX,axY,axZ, ...
                zeros(size(axX)),zeros(size(axX)),12*ones(size(axX)),0, ...
                'Color',app.Cyan,'LineWidth',1.5,'MaxHeadSize',0.95);
            xlim(ax,[-52 52]);ylim(ax,[-52 52]);zlim(ax,[-52 110]);
            axis(ax,'equal');axis(ax,'off');view(ax,[28 24]);
            hold(ax,'off');
            app.makeLabel(ax.Parent,'MOTOR / AXIAL FLOW', ...
                [24 25 250 18],10,app.TextColor,'bold');

            ax=app.ESCAxes;
            hold(ax,'on');
            [vertices,faces]=cuboid(71,46,31.5);
            app.ESCSurface=patch(ax,'Vertices',vertices,'Faces',faces, ...
                'FaceColor',app.Orange,'EdgeColor','none');
            [X,Y,Z]=cylinder(3.3,12);
            surf(ax,-55*Z,23+X,15.75+Y, ...
                'FaceColor',[0.9 0.36 0.24],'EdgeColor','none');
            surf(ax,71+55*Z,23+X,15.75+Y, ...
                'FaceColor',[0.9 0.36 0.24],'EdgeColor','none');
            ecX=[-61 -15 31 -61 -15 31 -61 -15 31];
            ecY=[-1 -1 -1 23 23 23 47 47 47];
            ecZ=42*ones(1,9);
            app.ESCArrows=quiver3(ax,ecX,ecY,ecZ,12*ones(size(ecX)), ...
                zeros(size(ecX)),zeros(size(ecX)),0, ...
                'Color',app.Cyan,'LineWidth',1.5,'MaxHeadSize',0.95);
            xlim(ax,[-75 145]);ylim(ax,[-25 75]);zlim(ax,[-20 75]);
            axis(ax,'equal');axis(ax,'off');view(ax,[36 22]);
            hold(ax,'off');
            app.makeLabel(ax.Parent,'ESC / EXTERNAL FLOW', ...
                [324 131 210 17],9,app.TextColor,'bold');

            ax=app.BatteryAxes;
            [vertices,faces]=cuboid(162,46,66);
            app.BatterySurface=patch(ax,'Vertices',vertices,'Faces',faces, ...
                'FaceColor',app.Green,'EdgeColor','none');
            xlim(ax,[-12 176]);ylim(ax,[-12 70]);zlim(ax,[-10 94]);
            axis(ax,'equal');axis(ax,'off');view(ax,[32 22]);
            app.makeLabel(ax.Parent,'BATTERY / INTERNAL', ...
                [324 18 200 16],9,app.TextColor,'bold');
        end

        function r=collectResult(app,mission,ambientC)
            [t,tm,te,tb,mxm,mxe,mxb,d]=ThermalModel(mission,ambientC,app.Config);
            r=struct('time',t(:).','motor',tm(:).','esc',te(:).', ...
                'battery',tb(:).','maxMotor',mxm,'maxEsc',mxe, ...
                'maxBattery',mxb,'diag',d,'mission',mission);
        end

        function ok=runSimulation(app)
            ok=false;
            app.stopPlayback();
            try
                ambientC=app.AmbientField.Value;
                new2=app.collectResult(2,ambientC);
                new3=app.collectResult(3,ambientC);
                app.Result2=new2;
                app.Result3=new3;
                app.Mission=str2double(app.MissionDropDown.Value);
                app.selectMission();
                app.makeComparison();
                app.ParamHint.Text='Both missions updated from current parameter settings.';
                app.ParamHint.FontColor=app.Green;
                app.BatteryHNote.Text=sprintf( ...
                    'Battery h: %.2f W/(m^2 K) (assumed)',app.Config.battery.h);
                ok=true;
            catch ME
                uialert(app.UIFigure,ME.message,'Simulation error');
                app.ParamHint.Text=['Simulation error: ' ME.message];
                app.ParamHint.FontColor=[1 0.35 0.35];
            end
        end

        function selectMission(app)
            if app.Mission==2
                app.Current=app.Result2;
            else
                app.Current=app.Result3;
            end
            r=app.Current;
            app.TimeSlider.Limits=[r.time(1) r.time(end)];
            app.TimeSlider.MajorTicks=linspace(r.time(1),r.time(end),6);
            app.TimeSlider.MajorTickLabels=arrayfun( ...
                @(v)sprintf('%.0f',v),app.TimeSlider.MajorTicks, ...
                'UniformOutput',false);

            ax=app.TempAxes;
            cla(ax);
            hold(ax,'on');
            a=plot(ax,r.time,r.motor,'Color',app.Blue,'LineWidth',2.4);
            b=plot(ax,r.time,r.esc,'Color',app.Orange,'LineWidth',2.4);
            c=plot(ax,r.time,r.battery,'Color',app.Green,'LineWidth',2.4);
            lgd=legend(ax,[a b c],{'Motor','ESC','Battery'}, ...
                'Location','northwest','FontSize',11, ...
                'TextColor',app.TextColor,'Color',app.PanelColor, ...
                'EdgeColor',app.PanelColor);
            lgd.AutoUpdate='off';
            low=min([r.motor,r.esc,r.battery])-3;
            high=max([r.motor,r.esc,r.battery])+4;
            xlim(ax,[r.time(1) r.time(end)]);
            ylim(ax,[low high]);
            app.CursorLine=plot(ax,[r.time(1) r.time(1)], ...
                [low high],'--','Color',[0.93 0.97 1],'LineWidth',1.25);
            colors=[app.Blue;app.Orange;app.Green];
            app.TempPointHandles=gobjects(1,3);
            for k=1:3
                app.TempPointHandles(k)=plot(ax,r.time(1),r.motor(1),'o', ...
                    'MarkerSize',7,'MarkerFaceColor',colors(k,:), ...
                    'MarkerEdgeColor',app.BG);
            end
            hold(ax,'off');
            app.configureAxes(ax,false);
            app.MaxColorTemp=max([65,app.Result2.maxMotor,app.Result2.maxEsc, ...
                app.Result3.maxMotor,app.Result3.maxEsc,app.AmbientField.Value+15]);
            app.MotorMaxValue.Text=sprintf('MAX  %.1f C',r.maxMotor);
            app.ESCMaxValue.Text=sprintf('MAX  %.1f C',r.maxEsc);
            app.BatteryMaxValue.Text=sprintf('MAX  %.1f C',r.maxBattery);
            app.updateFrame(r.time(1));
        end

        function makeComparison(app)
            ax=app.ComparisonAxes;
            cla(ax);
            hold(ax,'on');
            a=plot(ax,app.Result2.time,app.Result2.motor,'-', ...
                'Color',app.Blue,'LineWidth',2.0);
            b=plot(ax,app.Result2.time,app.Result2.esc,'-', ...
                'Color',app.Orange,'LineWidth',2.0);
            c=plot(ax,app.Result2.time,app.Result2.battery,'-', ...
                'Color',app.Green,'LineWidth',2.0);
            d=plot(ax,app.Result3.time,app.Result3.motor,'--', ...
                'Color',app.Blue,'LineWidth',1.8);
            e=plot(ax,app.Result3.time,app.Result3.esc,'--', ...
                'Color',app.Orange,'LineWidth',1.8);
            f=plot(ax,app.Result3.time,app.Result3.battery,'--', ...
                'Color',app.Green,'LineWidth',1.8);
            t2=app.Result2;t3=app.Result3;
            xlim(ax,[0 max(t2.time(end),t3.time(end))]);
            allT=[t2.motor t2.esc t2.battery t3.motor t3.esc t3.battery];
            ylim(ax,[min(allT)-3 max(allT)+4]);
            legend(ax,[a b c d e f], ...
                {'M2 Motor','M2 ESC','M2 Battery', ...
                 'M3 Motor','M3 ESC','M3 Battery'}, ...
                'Location','northwest','NumColumns',3,'FontSize',10, ...
                'TextColor',app.TextColor,'Color',app.PanelColor, ...
                'EdgeColor',app.PanelColor);
            hold(ax,'off');
            app.configureAxes(ax,false);
            app.ComparisonNote.Text=sprintf( ...
                'M2 %.0f s / M3 %.0f s',t2.time(end),t3.time(end));
        end

        function updateFrame(app,selectedTime,updateSlider)
            if isempty(app.Current)
                return
            end
            r=app.Current;
            t=max(r.time(1),min(selectedTime,r.time(end)));
            if nargin<3 || updateSlider
                app.TimeSlider.Value=t;
            end
            % Interpolate over the Euler grid for smooth playback readouts.
            motorT=interp1(r.time,r.motor,t);
            escT=interp1(r.time,r.esc,t);
            batteryT=interp1(r.time,r.battery,t);
            speed=interp1(r.time,r.diag.velocity,t);
            hM=interp1(r.time,r.diag.hMotor,t);
            hE=interp1(r.time,r.diag.hEsc,t);
            qM=interp1(r.time,r.diag.qConvMotor,t);
            qE=interp1(r.time,r.diag.qConvEsc,t);
            traveled=interp1(r.time,r.diag.airDistance,t);

            app.PlaybackTimeLabel.Text=sprintf('%05.1f / %05.1f s',t,r.time(end));
            app.SpeedValue.Text=sprintf('%.1f m/s',speed);
            app.MotorValue.Text=sprintf('%.1f C',motorT);
            app.ESCValue.Text=sprintf('%.1f C',escT);
            app.BatteryValue.Text=sprintf('%.1f C',batteryT);
            app.HMotorValue.Text=sprintf('%.1f W/(m^2 K)',hM);
            app.HESCValue.Text=sprintf('%.1f W/(m^2 K)',hE);
            app.QMotorValue.Text=sprintf('%.2f W',qM);
            app.QESCValue.Text=sprintf('%.2f W',qE);
            if t<r.diag.takeoffDuration
                phase='TAKEOFF';
                app.PhaseLabel.FontColor=app.Orange;
            else
                phase='CRUISE';
                app.PhaseLabel.FontColor=app.Cyan;
            end
            app.PhaseLabel.Text=sprintf('M%d / %s  |  t = %.1f s', ...
                app.Mission,phase,t);
            app.CursorLine.XData=[t t];
            app.TempPointHandles(1).XData=t;
            app.TempPointHandles(1).YData=motorT;
            app.TempPointHandles(2).XData=t;
            app.TempPointHandles(2).YData=escT;
            app.TempPointHandles(3).XData=t;
            app.TempPointHandles(3).YData=batteryT;
            app.MotorSurface.FaceColor=app.temperatureColor(motorT);
            app.MotorCap.FaceColor=app.MotorSurface.FaceColor;
            app.ESCSurface.FaceColor=app.temperatureColor(escT);
            app.BatterySurface.FaceColor=app.temperatureColor(batteryT);

            % STATIC geometry; translate only quiver arrows along flow paths.
            % Lower visual distance scale avoids the apparent bouncing and
            % aliasing of the earlier streak-based animation.
            motorDistance=traveled*0.32;
            arrowIndex=0:11;
            app.MotorArrows.ZData=mod(motorDistance+ ...
                floor(arrowIndex/4)*46,158)-48;
            escDistance=traveled*0.40;
            app.ESCArrows.XData=mod(escDistance+ ...
                mod(0:8,3)*54,205)-61;
            if speed<0.10
                dim=[0.24 0.35 0.41];
                app.MotorArrows.Color=dim;
                app.ESCArrows.Color=dim;
            else
                app.MotorArrows.Color=app.Cyan;
                app.ESCArrows.Color=app.Cyan;
            end
        end

        function color=temperatureColor(app,tempC)
            low=app.AmbientField.Value;
            fraction=max(0,min(1,(tempC-low)/max(1,app.MaxColorTemp-low)));
            knots=[0.0 0.46 0.77 1.0];
            colors=[0.19 0.57 0.97;0.28 0.87 0.79; ...
                    1.00 0.74 0.26;1.00 0.29 0.30];
            color=[interp1(knots,colors(:,1),fraction), ...
                   interp1(knots,colors(:,2),fraction), ...
                   interp1(knots,colors(:,3),fraction)];
        end

        function stopPlayback(app)
            app.IsPlaying=false;
            if ~isempty(app.PlaybackTimer)
                try
                    if isvalid(app.PlaybackTimer) && strcmp(app.PlaybackTimer.Running,'on')
                        stop(app.PlaybackTimer);
                    end
                catch
                end
            end
            if ~isempty(app.PlayButton) && isgraphics(app.PlayButton)
                app.PlayButton.Text='PLAY';
            end
        end

        function scrub(app,value)
            app.stopPlayback();
            app.updateFrame(value,false); % Preserve slider during ValueChangingFcn.
        end

        function resetPlayback(app)
            app.stopPlayback();
            if ~isempty(app.Current)
                app.updateFrame(app.Current.time(1));
            end
        end

        function speedChanging(app,value)
            % Reset the wall-clock reference, avoiding speed-slider jumps.
            if app.IsPlaying
                currentTime=app.TimeSlider.Value;
                app.PlaybackStartTime=currentTime;
                app.PlaybackClock=tic;
            end
            app.PlaybackSpeed=value;
            app.SpeedSliderLabel.Text=sprintf('ANIMATION SPEED  %.2fx',value);
        end

        function togglePlay(app)
            if isempty(app.Current)
                return
            end
            if app.IsPlaying
                app.stopPlayback();
                return
            end
            if app.TimeSlider.Value>=app.Current.time(end)-0.05
                app.updateFrame(app.Current.time(1));
            end
            app.PlaybackStartTime=app.TimeSlider.Value;
            app.PlaybackClock=tic;
            app.IsPlaying=true;
            app.PlayButton.Text='PAUSE';
            start(app.PlaybackTimer);
        end

        function playbackTick(app)
            if ~app.IsPlaying || ~isgraphics(app.UIFigure) || isempty(app.Current)
                return
            end
            % Real elapsed wall time -> steady playback independent of UI FPS.
            % 0.05-s timer aims for smooth ~20 FPS; dropped frames do not
            % change the underlying simulated elapsed time.
            try
                t=app.PlaybackStartTime+toc(app.PlaybackClock)*app.PlaybackSpeed;
                t=min(t,app.Current.time(end));
                app.updateFrame(t);
                drawnow limitrate;
                if t>=app.Current.time(end)
                    app.stopPlayback();
                end
            catch ME
                app.stopPlayback();
                if isgraphics(app.UIFigure)
                    uialert(app.UIFigure,ME.message,'Playback error');
                end
            end
        end
    end
end

function [vertices,faces]=cuboid(lengthX,widthY,heightZ)
% Simple visual-only cuboid geometry in millimetres.
    vertices=[0 0 0;lengthX 0 0;lengthX widthY 0;0 widthY 0; ...
              0 0 heightZ;lengthX 0 heightZ; ...
              lengthX widthY heightZ;0 widthY heightZ];
    faces=[1 2 3 4;5 6 7 8;1 2 6 5; ...
           2 3 7 6;3 4 8 7;4 1 5 8];
end
