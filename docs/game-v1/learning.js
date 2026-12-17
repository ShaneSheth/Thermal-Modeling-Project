// Mission-specific question pools. Answers describe the classroom model or
// general first-law relationships, rather than certified aircraft limits.
const q=(title,prompt,choices,correct,why)=>({title,prompt,choices,correct,why});
export const EXTRA_QUESTIONS=[
 q('ENERGY ACCOUNTING','A motor receives 500 W electrically and delivers 400 W at its shaft. Ignoring other storage, how much power becomes heat?',['100 W','400 W','500 W','900 W'],0,'The motor energy balance gives heat loss = electrical input − shaft output = 100 W. Its efficiency is 80%.'),
 q('CARGO EFFICIENCY','At the same shaft output, which motor produces less waste heat?',['One with 75% efficiency','Both generate the same loss','One with 90% efficiency','The heavier motor, regardless of efficiency'],2,'Efficiency = useful shaft output / electrical input. At a fixed shaft output, higher efficiency requires less input and leaves less waste heat.'),
 q('ESC CHECK','An electronic speed controller supplies 480 W to the motor from 500 W of input. What is the ESC loss?',['480 W','20 W','980 W','0 W'],1,'Power into the ESC minus power out is 20 W; the difference is modeled as heat.'),
 q('RACE STRATEGY','At equal resistance, which draws less resistive heat?',['45 A','30 A','60 A','All three are equal'],1,'I²R means reducing current from 60 A to 30 A reduces resistive heating to one quarter.'),
 q('ENERGY IN A SPRINT','Your system consumes 600 W for 60 seconds. How much electrical energy is used?',['600 Wh','60 Wh','36,000 Wh','10 Wh'],3,'Energy = power × time. A minute is 1/60 hour, so 600 W × 1/60 h = 10 Wh.'),
 q('COOLING DURING A CLIMB','The aircraft climbs slowly at high power. Which combination is most likely to increase motor temperature?',['High heat generation and weak airflow','Low current and stronger airflow','Cool ambient air and reduced power','Turning off the HUD'],0,'A climb may demand high electrical power while airspeed is lower. Larger losses and weaker forced convection can increase the rate of temperature rise.'),
 q('THERMAL INERTIA','Two components absorb the same net heat energy. Which shows the smaller temperature increase?',['The lower thermal mass','The one with larger m cₚ','The one with the larger current rating, always','Both always warm equally'],1,'ΔT = Q/(m cₚ). A greater thermal capacitance means a smaller temperature change for the same net energy input.'),
 q('RIDGE VENT','Opening the aircraft cooling vent increases the modeled convection coefficient. What changes directly?',['Cell count','Motor winding resistance','Heat rejection from exposed components','Battery capacity'],2,'The vent multiplies the exposed convection coefficient. For the same component temperature above ambient, hA(T − T∞) increases.'),
 q('HOT DAY MARGIN','At the same component temperature of 60°C, compare ambient air at 20°C and 40°C. How much convection is available in the hotter air, at constant h and A?',['Twice as much','Half as much','The same','Four times as much'],1,'The driving temperature differences are 40°C and 20°C, respectively. The hotter air permits half the heat rejection at the same h and area.'),
 q('HEAT BALANCE','When heat generation and convective heat rejection exactly balance, what happens to the modeled component temperature?',['It always falls to ambient','It doubles','It rises at maximum rate','It stays constant'],3,'The net energy storage rate is zero, so mcₚ dT/dt = 0. This is the steady thermal condition.'),
 q('DESERT DESIGN','Which change improves heat rejection from the motor without directly changing its electrical loss at a fixed operating point?',['Increase exposed cooling area or h','Raise ambient temperature','Insulate the motor','Reduce cooling airflow'],0,'More exposed area or a greater convection coefficient increases hA(T − T∞) when the motor is warmer than ambient.'),
 q('ISLAND RANGE','A 5 Ah battery supplies a constant 10 A in an ideal charge-capacity estimate. Roughly how long before it reaches zero charge?',['5 min','2 hours','30 min','10 hours'],2,'Duration = 5 Ah / 10 A = 0.5 h, or 30 minutes. Real batteries and the game may have variable current.'),
 q('POWER AND ENDURANCE','At the same battery energy capacity, what typically helps you stay airborne longer?',['Higher average electrical consumption','Lower average electrical consumption while maintaining flight','Always flying at maximum throttle','Increasing battery resistance'],1,'Endurance is approximately available energy divided by average electrical power. The aircraft still needs adequate thrust and airspeed.'),
 q('BATTERY TERMINALS','As current through a battery with internal resistance increases, what happens to the internal voltage drop?',['It decreases','It becomes zero','It stays fixed','It increases'],3,'The internal voltage drop is IR. Higher current produces a larger drop at fixed resistance and also raises I²R losses.'),
 q('FIRST LAW','A component generates 50 W of heat and rejects 30 W to the air. What is the instantaneous rate of energy storage?',['20 W','80 W','−20 W','0 W'],0,'The net thermal energy storage is 50 − 30 = 20 W, so its modeled temperature rises.'),
 q('TEMPERATURE TREND','After lowering throttle, a warm motor is still hotter than ambient. When will its temperature begin to fall?',['Whenever the motor is running','Only when airspeed is zero','When heat rejection exceeds heat generation','When the battery reaches 100%'],2,'Cooling occurs when Q̇out exceeds Q̇gen, making dT/dt negative. Lower power can help shift that balance.'),
 q('FLIGHT LAB','You want to test how cooling affects peak temperature. Which is the fairest comparison?',['Change every component and the mission','Keep the mission and power profile the same, change only cooling','Change ambient temperature and motor together','Compare just the paint colors'],1,'A controlled experiment isolates one variable. The Hangar diagnostics uses the same prescribed bench profile to compare builds.'),
 q('PROPELLER LOAD','Why can changing propeller geometry change motor temperature?',['It changes motor load, current and therefore electrical loss','Paint changes the battery chemistry','It makes the air temperature constant','It removes the need for electrical input'],0,'Propeller load and motor torque must balance. A different diameter or pitch may change speed and current, which changes motor losses.'),
 q('THERMAL PROTECTION','A component is warm and you open its cooling vent. What is the expected effect in this simulation?',['Instantly refill the battery','Increase heat rejection, changing the subsequent temperature trend','Increase the heat generation equation','Set all temperatures to ambient instantly'],1,'Convection increases immediately, but components have thermal capacitance. Temperature changes over time, not instantaneously.'),
 q('MOTOR LOSS','The motor winding current rises while resistance is constant. Which loss increases quadratically?',['Shaft output','Ambient temperature','Winding Joule heating','Battery capacity'],2,'Winding copper loss is I_motor²R. It is one contribution to the electrical-to-shaft power loss.'),
 q('TEMPERATURE TARGET','What does the game’s 60°C classroom target actually mean?',['A universal failure temperature for real aircraft','A scoring benchmark for this illustrative simulation','The temperature of the outside air','The minimum temperature the motor needs'],1,'The 60°C target is a classroom comparison and scoring rule. Real allowable temperatures depend on the actual components and specifications.')
];
// Indices 0–5 are the original questions; the added questions begin at 6.
export const QUESTION_POOLS={
 harbor:[0,6,7,8,20,23],race:[1,9,10,23,25,20],
 mountain:[2,11,12,13,20,24],desert:[3,14,15,16,24,26],
 endurance:[4,17,18,19,10,8],free:[0,2,6,20,21,22,23,26]
};
export const HEAT_POOL=[5,13,15,16,21,24,25,26];
export const MISSION_TIPS={
 harbor:'Try an efficient ESC and balanced throttle: electrical power not delivered to the shaft becomes heat.',
 race:'Speed costs energy. Watch current because resistive heat scales with current squared.',
 mountain:'High climb power can raise losses while low airspeed reduces forced convection.',
 desert:'Hot ambient air reduces the temperature difference that drives convection. Try the high-flow scoop.',
 endurance:'Energy used is power integrated over time. A bigger battery and lower cruise power can preserve charge.',
 free:'Experiment with throttle or cooling one at a time, then compare your live propulsion temperatures.'
};
export function chooseQuestion(s,pool,random=Math.random){
 const used=new Set(s.questions.map(x=>x.id)),unused=[...new Set(pool)].filter(id=>!used.has(id));
 if(!unused.length)return null;
 const fresh=unused.filter(id=>!s.recentQuestions.includes(id)),options=fresh.length?fresh:[unused.reduce((a,b)=>s.recentQuestions.indexOf(a)<=s.recentQuestions.indexOf(b)?a:b)];
 return options[Math.min(options.length-1,Math.floor(random()*options.length))];
}
