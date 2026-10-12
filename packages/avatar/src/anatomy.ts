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
export const silhouette='M108 73 Q91 67 96 42 Q96 19 120 18 Q144 19 144 42 Q149 67 132 73 L135 85 Q171 89 187 103 Q201 121 199 144 L207 189 222 246 216 267 202 266 199 249 183 200 174 168 162 137 159 178 151 212 Q171 243 167 283 L157 344 163 377 154 444 155 483 169 496 168 505 141 505 132 483 130 440 123 391 120 349 117 391 110 440 108 483 99 505 72 505 71 496 85 483 86 444 77 377 83 344 73 283 Q69 243 89 212 L81 178 78 137 66 168 57 200 41 249 38 266 24 267 18 246 33 189 41 144 Q39 121 53 103 Q69 89 105 85 Z';
