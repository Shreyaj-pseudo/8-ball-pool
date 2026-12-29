# Plan 01 — First-person 8-ball

**Baseline** · Desktop browser · Three.js · Two people sharing one keyboard and mouse

Ethan walks around the table until he sees a cut into the corner. He presses **E**, plants his bridge hand and lowers his head behind the cue. He can still change his mind, stand up and walk to the other rail. If he takes the shot, the speed and straightness of his stroke matter. When Maya takes over, she sees the same table from her own position.

Plan 01 is complete when two people can play a full rack from break to result and start a rematch. The pub and characters follow the stylized references. Shot selection, execution and ball movement should feel like playing on a real table.

## 1. Camera and visual direction

Use the five views below as camera and art targets for **one continuous 3D room**. Ball positions, furniture and people stay consistent when the camera moves. The pictured ball layouts illustrate framing. The game starts with a full rack.

| Reference | What to reproduce |
| --- | --- |
| [02 · Standing at the head rail](reference-images/stylized/02-standing-head-rail.png) | Upright cue in the right hand, view down the table, readable pockets and diamonds. |
| [03 · Walking along the side](reference-images/stylized/03-standing-side-rail.png) | Enough room to walk the perimeter and judge cuts from either side. |
| [04 · Corner and room](reference-images/stylized/04-standing-corner-environment.png) | Warm wood, brick, evening windows, cue rack, seating and green sleeves. Put the wall scoreboard beside the cue rack. |
| [05 · Getting down](reference-images/stylized/05-getting-down-for-shot.png) | The cue swings into line, the left hand reaches forward and the head follows. This is a moment in the transition. |
| [01 · Down on the shot](reference-images/stylized/01-first-person-aiming.png) | Low, steady eyes over the shaft, bridge hand in the foreground and a clear view past the cue ball. |

![Target sightline at address](reference-images/stylized/01-first-person-aiming.png)

**Ethan** wears a grey sweatshirt and carries a natural maple cue. **Maya** wears a forest-green sweater and carries a dark walnut cue. Both are right-handed and play with identical reach, cue response and physics. Show the active player's hands and sleeves in first person. The other player waits nearby as a full character, watches the table and moves clear of the shooting line.

Generate the table, cushion profiles, pocket openings, balls, markings, cues and key surface textures procedurally. Use matching rigged characters and licensed secondary models where helpful, including bar furniture, upholstery and background props. Keep source and license records. Imported trim must fit the collision geometry.

Bake the three brass overhead lamps and warm bar lighting into the static scene. Light moving objects consistently with the room. Add soft contact shadows beneath balls, hands and cues, curved room reflections on the balls from an environment capture, and small lamp highlights. Keep broad, subdued highlights on polished wood and almost none on felt. Avoid mirror-like floors and rails. Use subtle patron idle motions, low conversation and room tone. Let the cue strike, miscue, ball clicks, cushion thuds and pocket drops stand out.

## 2. From menu to handover

**Play · Settings · Controls** appear over a slow view of the live pub. Settings include look and stroke sensitivity, audio levels and graphics quality. Play begins a local match. Require a mouse-type click and successful pointer lock to start. Explain how to retry if capture fails. Reject touch-only play. Browsers may identify a trackpad as a mouse, so recommend a physical mouse.

| When | Input | Behaviour |
| --- | --- | --- |
| Standing | WASD, Shift, mouse | Walk, hold Shift to move slowly, look freely. Keep the camera clear of the table, walls and furniture. |
| Near a plausible shot line | E | Lower smoothly through reference 05 into 01. Press E again before striking to stand. |
| Down on the shot | Mouse, wheel | Horizontal motion adjusts aim. Vertical motion adjusts eye height or pitch. Wheel adjusts cue elevation within clearance limits. |
| Choosing spin | Hold right mouse, move, release | Show a translucent cue ball **centred on screen**. Freeze aim and camera. Release commits the last marker position and hides the diagram. |
| Stroking | Hold left mouse, pull back, push forward | Move the cue along the selected line. Strike only when the tip reaches the ball on the forward stroke. |
| Balls moving | F | Fast-forward the rest of this shot until settled. The next shot starts at normal speed. |
| Between strokes | Hold Tab | Ease the camera to the **physical wall scoreboard**. Release to return to the exact prior view and aim. |
| Placing the cue ball or calling the 8 | V, mouse, left click | Switch between standing and bird's-eye views, point, then confirm. Both views support both actions. |
| Handover | Space | The incoming player accepts control after the fade and name prompt. |
| Gameplay | Escape or loss of pointer lock | Pause, cancel any uncommitted stroke and require an explicit click to resume. |

### Getting down and striking

1. Use the player's position relative to the cue ball to establish the initial line. Make small stance corrections only. Never snap to an object ball or pocket. A large change requires standing and walking around.
2. Place the bridge on the cloth or rail, adjust the torso and elevate the cue as needed. Automatically supply a mechanical bridge for long reaches. Check the cue's swept path against rails and other balls. If clearance is impossible, block the stroke and suggest repositioning.
3. Start each new shot with centre contact. Reopening the spin selector restores the last selection for that shot. Keep the marker inside the ball silhouette, including the risky outer region. Move the actual tip with the marker. No trajectory lines, ghost balls or power bar.
4. Lock ordinary aiming while stroking. Allow repeated practice strokes short of contact. Releasing early withdraws the cue safely. Measure forward speed near contact from timestamped mouse movements. Apply dampened sideways motion to the delivered stroke so execution errors come from the player's hand. Calibrate across mouse sensitivities and frame rates.
5. Follow through for roughly one second, then rise smoothly. Allow looking and walking while balls roll. **F** advances extra simulation ticks, leaves the camera at normal speed and suppresses bursts of overlapping audio. Never skip rule events.

Only one interaction owns mouse movement at a time. Spin selection, scoreboard inspection, setup and pause cannot fire the cue. Cancel unfinished input on focus loss. A committed shot resumes from its saved simulation state.

### Wall scoreboard, placement and pocket calls

The wall board shows names, current shooter, open table or assigned groups, remaining numbered balls and any called pocket. Use a short notice for fouls, group assignment and turn changes. Keep the shooting view clear. During Tab inspection, suspend shot controls and preserve the player's stance. Leave browser keyboard navigation intact in menus.

During setup, project the standing sightline or overhead cursor onto the same table coordinates. Show a translucent cue ball, with a red outline and an invalid-placement symbol over a ball, cushion, pocket or restricted area. For a call, highlight the selected pocket and show its name. Confirm with a click. Switching views preserves the candidate. Return to the standing position after confirmation. When both actions are required, place first and call second. While standing on the 8, click another pocket to revise the call before getting down. Clear the call after every shot.

**Working defaults for playtesting** — V toggles overhead only during setup. Every stroke is first-person. Hold Tab to inspect the board. Press F once to accelerate to rest. These bindings and timing values can be tuned without changing the rules.

## 3. One rack of local 8-ball

Use simplified house rules. Only the 8 requires a called pocket. The following defaults settle edge cases for the first implementation.

| Situation | Ruling |
| --- | --- |
| Start | Ethan breaks first. Alternate the breaker on rematches. Rack 15 balls with the 8 in the centre, a solid and a stripe at opposite back corners, apex on the foot spot. Place the cue ball behind the head string. |
| Break | Pocket an object ball or send at least four distinct object balls to rails. Re-rack an illegal spread for the incoming breaker. Re-spot an 8 made on the break, using the nearest free spot along the long string toward the foot rail if blocked. A scratch on an otherwise valid spread gives the opponent ball-in-hand. A legal dry break passes the turn with the cue ball where it stopped. |
| Open table | A legal pot on the break keeps the shooter at the table. Groups stay open. The first legally pocketed solid or stripe after the break sets the shooter's group. If both fall, use pocket event order, then ball number for a tie. |
| Ordinary shot | Hit a legal object ball first, then pocket a ball or cause a rail contact. On an open table either group is legal first. Once assigned, hit your own group first until cleared, then hit the 8 first. Keep shooting after legally potting your own ball. A legal shot that pockets none of your balls passes the turn without ball-in-hand. Other potted balls stay down. |
| Foul | A scratch, missing every ball, wrong first contact or no subsequent rail or pot gives the opponent ball-in-hand anywhere on playable cloth. A miscue is judged by the resulting shot. |
| The 8 | The shooter must have cleared their group **before** this shot and called a pocket. Legally sink the 8 there to win. An early 8, wrong pocket or foul while sinking it loses the rack, except on the break. Missing the 8 follows ordinary turn and foul rules. |
| Handover | After all motion settles, resolve the shot once. If the turn changes, fade, show the incoming name and foul reason if any, then wait for Space. If the shooter continues, stay in their view. |
| Result | Show the winner and reason. Offer Rematch or Menu. Clear group, spin, call, placement and fast-forward state on a new rack. |

## 4. Simulation and testing contract

Keep the physics and rules runnable without Three.js, a browser, wall-clock time or audio. The renderer reads snapshots. A human stroke produces the same kind of shot command that a future agent or remote player can submit.

| Part | Responsibility |
| --- | --- |
| Table definition | One set of dimensions for the mesh, contacts, pocket geometry, legal placement and camera picking. Use metres, seconds, kilograms and radians internally. |
| Match state | Rack seed, ball identities, positions, orientation, linear and angular velocity, pocket status, shooter, groups, phase, placement rights and call. |
| Actions | Validate placement, pocket call and shot against the current phase. Record delivered direction, speed, tip offset and elevation after converting input. Reject impossible states and duplicate shots. |
| Simulation | Advance fixed ticks. Emit ordered events for tip contact or miscue, ball contacts, rail contacts, pocket entries and rest. |
| Rules | Consume the shot-start state and events to determine groups, fouls, next shooter and result. Keep UI and camera changes separate. |
| Reproduction | Save the initial state, simulation version and actions for test cases. Run to rest without drawing frames. Compare event order and final state on the same build and runtime. |

### Physics model

- **Equipment.** Use a 9 ft table with a 2.54 × 1.27 m playing surface, 57.15 mm balls at 170 g each and medium-fast green cloth. Start with 114.3 mm corner mouths and 127 mm side mouths. Model distinct jaw angles, rounded noses and shelf depths from the [WPA equipment specifications](https://wpapool.com/wp-content/uploads/2024/01/RECOMMENDED-EQUIPMENT-SPECIFICATIONS.pdf).
- **Time and contacts.** Start at 240 fixed ticks per simulated second. Within each tick find the earliest swept contact, advance to it, resolve simultaneous contacts in stable order and finish the remaining time. Test tightly packed breaks, grazing contacts and balls touching a rail. Interpolate rendering separately.
- **Cue impact.** Apply an impulse at the delivered contact point. Compute spin from the offset and impulse. Assume a chalked tip. If the tangential impulse required for grip exceeds available friction, let the tip slip, reduce transfer and derive the deflection and spin from the glancing contact. Pair the event with a distinct sound and animation. Tune against controlled shots.
- **Cloth.** Simulate planar travel with full angular velocity. Use contact slip to transition from sliding to rolling. Apply rolling resistance and separate sidespin decay. Integrate orientation so stripes and numbers roll correctly. Require sustained low motion before declaring rest.
- **Balls and cushions.** Resolve normal impact with restitution and tangential friction at the contact point. Include spin transfer and collision-induced throw. Use the cushion nose height and local normal for rail impacts so angle, speed and sidespin affect banks. Calibrate cloth and rubber separately. [Mathavan, Jackson and Parkin](https://irep.ntu.ac.uk/id/eprint/31391/1/PubSub8899_Mathavan.pdf) provide a reference for the dynamics and measurement approach.
- **Pockets.** Let a ball strike a jaw, rattle, hang or rebound until it crosses the shelf's drop boundary. Record a single pocket event and animate the descent. Count the actual pocket for the 8. Keep cue elevation within the grounded model. Airborne play, massé and detailed swerve are deferred.

## 5. Milestones and acceptance checks

Build in order. Keep each checkpoint runnable, using simple geometry and test shots until the full interaction is available. Automated fixtures are development tools. The player-facing mode is local pass-and-play only.

| ID | Deliverable | Advance when |
| --- | --- | --- |
| 01.1 | Browser shell and independent simulation | A seeded rack loads in the browser and a headless test. The same inputs reproduce the same initial state. |
| 01.2 | Procedural equipment | All 16 balls fit without overlap. Six pocket openings, rail noses and placement bounds match their visible geometry from standing and overhead. |
| 01.3 | Ball, cloth, rail and pocket physics | Repeat straight hits, cuts, banks, jaw rattles and full breaks. No tunnelling or lasting overlap. Unpowered collisions create no net energy. All tests reach rest. |
| 01.4 | Movement and stance | Walk every rail, lower through 05 to 01 and stand again without a camera cut, clipping or auto-targeting. Check a rail bridge and long reach. |
| 01.5 | Physical stroke and spin | Reproduce a stop shot, draw, follow, opposite sidespin banks, lateral error and a miscue. Spin selection preserves aim. Cancelled practice strokes never fire. Compare normal and F playback. |
| 01.6 | Complete local rack | Play from break to rematch. Test open table, fouls, both setup views, calls, early and winning 8s, handover and Space. Verify the same placement and call in both views. |
| 01.7 | Stylized pub and lighting | Compare the room at all five reference angles. Verify readable balls, restrained reflections, stable shadows and a clear walking route. |
| 01.8 | Players and patrons | Swap Ethan and Maya. Check sleeves, cues, idle opponent and bridge poses near corners, obstructing balls and far rails. No gameplay advantage changes with the player. |
| 01.9 | Menu, audio and transitions | Test pointer capture, pause and resume, wall scoreboard return, accelerated audio and turn prompts. Verify Tab restores the exact shot line and contact point. |
| 01.10 | Validation and release | Replay the same fixtures at 30, 60 and 144 render FPS and with F. Require matching shot events, rules outcomes and settled positions within 0.1 mm on one runtime. Profile a busy break and full room against 1080p/60 FPS on a documented mid-range dedicated GPU. Complete a two-person playtest. |

Record the tested browser, GPU, mouse settings, frame times and any physics calibration changes at 01.10. Compare speed, stopping distance and rebound angles against measured shots. Repeatability alone cannot establish realism.

### 01.10 table calibration

The opening rack uses seeded offsets of up to 0.2 mm on each axis, followed by separation of overlapping balls. The apex stays on the foot spot. The compression solver accounts for the time needed to close small gaps. The 8 can stay near its spot or move substantially depending on the rack.

Use 0.21 for sliding friction, 0.0145 for rolling resistance and 15 rad/s² for sidespin deceleration. The slower bar cloth sits near the upper end of [published rolling resistance ranges](https://drdavepoolinfo.com/faq/physics/physical-properties/). Ball-to-ball friction varies with surface slip speed according to [Alciatore TP A.14](https://drdavepoolinfo.com/technical_proofs/new/TP_A-14.pdf). Normal rolling follows the ball circumference. The renderer softens fast-moving markings to reduce flicker.

| Test | Result |
| --- | --- |
| Rail test at 0.5 m/s | 0.478 m of travel with no cushion contact |
| Rail test at 8 m/s | 10.27 m of travel with four cushion contacts, about 4.04 table lengths. The [WPA test](https://wpapool.com/wp-content/uploads/2024/01/RECOMMENDED-EQUIPMENT-SPECIFICATIONS.pdf) specifies a firm stroke without a fixed speed. |
| Straight break at 6 m/s | The 8 moved about 3.2 cm on the first break with seed 42. Repeated breaks use fresh rack gaps. |
| Playback | Identical events and final states at simulated 30, 60 and 144 FPS. Chrome fast-forward with F matched normal playback. |

For a measured comparison, record a straight roll and a bank on the same physical table with a fixed camera and known scale. Measure incoming speed, outgoing speed, rebound angle and stopping distance. Use the measured speed as the simulation input. The current values are provisional until that comparison is available.

## 6. How later work builds on Plan 01

Append new baseline features as **01.11 onward** with prerequisites and an acceptance check. Keep completed milestone numbers stable. A later numbered plan should name the Plan 01 checkpoint it builds on.

1. **Reinforcement learning after the baseline.** Start with a headless agent that observes table state and chooses legal placements, calls, aim, speed and spin. Use the same shot validation and physics as humans. Later move to rendered observations, then walking, stance selection and physical mouse strokes. Training and an AI opponent stay outside Plan 01.
2. **Online multiplayer.** Reuse the match state and validated actions. A future authoritative server can settle shots and distribute results without relying on identical floating-point behaviour across browsers. No networking is required for local play.
3. **Walkable menu.** A later plan can let players enter the pub and walk up to the table to begin. The first release starts from Play.
