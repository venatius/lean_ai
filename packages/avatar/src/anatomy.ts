import type { Muscle } from '@lean/shared';
export type Region={muscle:Muscle;path:string;mirror?:boolean};
// Original bilateral contours in a 240 x 520 anatomical coordinate space.
export const front:Region[]=[
 {muscle:'chest',path:'M116 100 Q91 84 72 101 L68 121 Q84 140 116 126 Z',mirror:true},
 {muscle:'front_delts',path:'M69 94 Q54 94 48 110 L52 132 67 120 Z',mirror:true},
 {muscle:'side_delts',path:'M48 104 Q36 117 39 137 L50 144 51 125 Z',mirror:true},
 {muscle:'biceps',path:'M50 137 Q64 133 61 158 L52 187 39 183 Z',mirror:true},
 {muscle:'forearms',path:'M38 188 L52 193 39 244 28 256 24 248 Z',mirror:true},
 {muscle:'abs',path:'M116 138 L105 136 103 153 116 155 Z M116 160 L103 159 102 178 116 179 Z M116 184 L102 182 104 203 116 216 Z',mirror:true},
 {muscle:'obliques',path:'M95 138 L79 133 82 169 92 203 100 213 97 173 Z',mirror:true},
 {muscle:'quads',path:'M96 240 Q69 236 71 272 L77 339 Q85 354 97 337 L107 280 Z',mirror:true},
 {muscle:'adductors',path:'M108 240 L118 247 107 310 100 322 101 278 Z',mirror:true},
 {muscle:'calves',path:'M80 362 Q73 381 84 416 L88 463 98 462 99 406 94 363 Z',mirror:true},
];
export const back:Region[]=[
 {muscle:'traps',path:'M115 77 L101 88 76 100 101 116 116 142 Z',mirror:true},
 {muscle:'rear_delts',path:'M74 98 Q49 93 43 119 L48 138 67 123 Z',mirror:true},
 {muscle:'side_delts',path:'M42 115 L37 130 40 146 49 143 48 129 Z',mirror:true},
 {muscle:'triceps',path:'M50 140 L65 134 59 168 49 188 38 183 Z',mirror:true},
 {muscle:'forearms',path:'M38 191 L51 195 37 245 27 255 24 247 Z',mirror:true},
 {muscle:'mid_back',path:'M113 144 L99 121 83 130 91 153 112 169 Z',mirror:true},
 {muscle:'lats',path:'M78 131 L89 154 110 175 101 202 88 193 79 168 Z',mirror:true},
 {muscle:'lower_back',path:'M116 173 L108 180 102 205 108 226 116 225 Z',mirror:true},
 {muscle:'glutes',path:'M114 229 Q86 213 75 238 L75 263 Q95 286 116 263 Z',mirror:true},
 {muscle:'hamstrings',path:'M76 278 L99 283 108 299 99 343 78 344 Z',mirror:true},
 {muscle:'calves',path:'M79 362 Q68 384 84 421 L88 464 98 464 99 408 94 361 Z',mirror:true},
];
// Separate leg contours and a relaxed arm stance retain space for every region.
export const silhouette='M108 76 Q94 69 96 47 Q95 23 120 22 Q145 23 144 47 Q146 69 132 76 L135 87 Q164 89 181 103 Q195 115 195 140 L203 187 220 244 Q226 259 215 267 L205 264 199 246 182 201 170 163 161 139 159 179 152 212 Q165 236 165 266 Q164 301 155 344 Q158 362 159 379 L151 444 152 482 167 495 Q173 503 165 506 L144 506 Q136 501 133 483 L130 441 124 390 123 341 125 292 120 277 115 292 117 341 116 390 110 441 107 483 Q104 501 96 506 L75 506 Q67 503 73 495 L88 482 89 444 81 379 Q82 362 85 344 Q76 301 75 266 Q75 236 88 212 L81 179 79 139 70 163 58 201 41 246 35 264 25 267 Q14 259 20 244 L37 187 45 140 Q45 115 59 103 Q76 89 105 87 Z';
