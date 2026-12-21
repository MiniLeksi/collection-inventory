// The haunting's drawings, taken from the approved design (our own). Written by a script; do not edit by hand.

export interface GuestSvg {
  name: string;
  /** How far below its place it starts, in the window's own measures (null: the usual 230). */
  rise: number | null;
  svg: string;
}

export const GUESTS: Record<'lib' | 'crypt', { clip: string; guests: GuestSvg[] }> = {
  "lib": {
    "clip": "<path d=\"M590 442V217Q596 152 690 110Q784 152 792 217V442Z\"></path>",
    "guests": [
      {
        "name": "vampire",
        "rise": null,
        "svg": "<g transform=\"translate(650 262)\"><path d=\"M-84 200Q-84 78 -36 52L0 70L36 52Q84 78 84 200Z\" fill=\"#0b090c\"></path><path d=\"M-66 84L-46 14L-10 62ZM66 84L46 14L10 62Z\" fill=\"#5a1a1e\"></path><path d=\"M-33 -12L-42 -24L-31 -26ZM33 -12L42 -24L31 -26Z\" fill=\"#a39c8e\"></path><path d=\"M-31 -30Q-33 18 -12 44Q0 54 12 44Q33 18 31 -30Q22 -54 0 -54T-31 -30Z\" fill=\"#beb7a8\"></path><path d=\"M8 -52Q28 -48 31 -30Q33 18 12 44Q6 49 2 50Q24 8 8 -52Z\" fill=\"#8f887a\"></path><path d=\"M-34 -18Q-38 -66 0 -68Q38 -66 34 -18Q27 -42 15 -43Q6 -43 0 -24Q-6 -43 -15 -43Q-27 -42 -34 -18Z\" fill=\"#0b090c\"></path><path d=\"M-26 -14L-6 -6L-8 4Q-20 8 -26 -14ZM26 -14L6 -6L8 4Q20 8 26 -14Z\" fill=\"#2a2023\"></path><g data-pupils=\"1\"><circle cx=\"-14\" cy=\"-3\" r=\"4\" fill=\"#c9392f\"></circle><circle cx=\"14\" cy=\"-3\" r=\"4\" fill=\"#c9392f\"></circle><circle cx=\"-14\" cy=\"-3\" r=\"1.600\" fill=\"#f5e6bc\"></circle><circle cx=\"14\" cy=\"-3\" r=\"1.600\" fill=\"#f5e6bc\"></circle></g><path d=\"M-3 6L-5 18H5L3 6\" fill=\"#8f887a\"></path><path d=\"M-14 28Q0 22 14 28Q0 36 -14 28Z\" fill=\"#3d1013\"></path><path d=\"M-8 27L-6 37L-3 27ZM8 27L6 37L3 27Z\" fill=\"#efe6d4\"></path></g><g data-knuckle=\"1\"><g transform=\"translate(604 344)\"><g transform=\"scale(1 1)\"><path d=\"M0 26Q-10 10 -13 -10M3 22Q-2 4 -3 -18M7 22Q8 4 8 -18M11 26Q18 12 20 -6M0 30Q-12 26 -20 16\" fill=\"none\" stroke=\"#b3ab9c\" stroke-width=\"5.500\" stroke-linecap=\"round\"></path><path d=\"M-2 24Q6 16 13 24L11 60H0Z\" fill=\"#b3ab9c\"></path><path d=\"M-13 -10l-2 -11l5 9ZM-3 -18l0 -12l4 11ZM8 -18l2 -12l2 12ZM20 -6l5 -10l-1 12ZM-20 16l-8 -6l5 8Z\" fill=\"#2a2428\"></path></g></g></g><g transform=\"translate(700 352)\"><g transform=\"scale(-1 1)\"><path d=\"M0 26Q-10 10 -13 -10M3 22Q-2 4 -3 -18M7 22Q8 4 8 -18M11 26Q18 12 20 -6M0 30Q-12 26 -20 16\" fill=\"none\" stroke=\"#b3ab9c\" stroke-width=\"5.500\" stroke-linecap=\"round\"></path><path d=\"M-2 24Q6 16 13 24L11 60H0Z\" fill=\"#b3ab9c\"></path><path d=\"M-13 -10l-2 -11l5 9ZM-3 -18l0 -12l4 11ZM8 -18l2 -12l2 12ZM20 -6l5 -10l-1 12ZM-20 16l-8 -6l5 8Z\" fill=\"#2a2428\"></path></g></g>"
      },
      {
        "name": "ghoul",
        "rise": null,
        "svg": "<g transform=\"translate(706 270)\"><path d=\"M-40 190Q-44 70 -16 48H16Q44 70 40 190Z\" fill=\"#17161a\"></path><path d=\"M-36 -18Q-36 -62 0 -62T36 -18Q36 8 24 22Q22 58 0 60Q-22 58 -24 22Q-36 8 -36 -18Z\" fill=\"#a3a592\"></path><path d=\"M8 -61Q36 -56 36 -18Q36 8 24 22Q22 58 2 60Q34 6 8 -61Z\" fill=\"#74776a\"></path><path d=\"M-28 -14Q-26 -28 -14 -26T-4 -8Q-8 4 -18 2T-28 -14ZM28 -14Q26 -28 14 -26T4 -8Q8 4 18 2T28 -14Z\" fill=\"#0b090c\"></path><g data-pupils=\"1\"><circle cx=\"-16\" cy=\"-11\" r=\"2.500\" fill=\"#e8d9a8\"></circle><circle cx=\"16\" cy=\"-11\" r=\"2.500\" fill=\"#e8d9a8\"></circle></g><path d=\"M-4 8L0 2L4 8L2 14H-2Z\" fill=\"#2a2a26\"></path><path d=\"M-14 28Q0 18 14 28Q16 52 0 54Q-16 52 -14 28Z\" fill=\"#0b090c\"></path><path d=\"M-10 27v6M-4 24v6M3 24v6M9 27v6M-6 51v-5M2 52v-5\" stroke=\"#cfc8ae\" stroke-width=\"2.500\"></path><path d=\"M-30 -40Q-50 -10 -44 40M-22 -54Q-44 -30 -50 10M30 -40Q48 -10 44 40M22 -54Q46 -34 50 4\" fill=\"none\" stroke=\"#24222a\" stroke-width=\"2.500\"></path></g><g data-knuckle=\"1\"><g transform=\"translate(640 330)\"><g transform=\"scale(1 1)\"><path d=\"M0 26Q-10 10 -13 -10M3 22Q-2 4 -3 -18M7 22Q8 4 8 -18M11 26Q18 12 20 -6M0 30Q-12 26 -20 16\" fill=\"none\" stroke=\"#b3ab9c\" stroke-width=\"5.500\" stroke-linecap=\"round\"></path><path d=\"M-2 24Q6 16 13 24L11 60H0Z\" fill=\"#b3ab9c\"></path><path d=\"M-13 -10l-2 -11l5 9ZM-3 -18l0 -12l4 11ZM8 -18l2 -12l2 12ZM20 -6l5 -10l-1 12ZM-20 16l-8 -6l5 8Z\" fill=\"#2a2428\"></path></g></g></g>"
      },
      {
        "name": "eyes",
        "rise": null,
        "svg": "<g transform=\"translate(652 300)\"><path d=\"M-70 160Q-76 -10 0 -44Q76 -10 70 160Z\" fill=\"#0b0a0e\"></path><g data-pupils=\"1\"><path d=\"M-34 4Q-22 -10 -10 6Q-22 12 -34 4ZM34 4Q22 -10 10 6Q22 12 34 4Z\" fill=\"#d9a441\"></path><path d=\"M-22 -4V10M22 -4V10\" stroke=\"#0b0a0e\" stroke-width=\"3.500\"></path></g></g>"
      }
    ]
  },
  "crypt": {
    "clip": "<path d=\"M268 822L266 776L272 752L269 742Q280 724 300 720L312 724L322 717Q350 720 366 742L371 756L367 770L374 790L372 822Z\"></path>",
    "guests": [
      {
        "name": "bones",
        "rise": 120,
        "svg": "<g transform=\"translate(322 776) scale(.74)\"><path d=\"M-34 -16Q-34 -52 0 -52T34 -16Q34 2 22 12V28Q0 38 -22 28V12Q-34 2 -34 -16Z\" fill=\"#b9ae96\"></path><path d=\"M6 -51Q34 -48 34 -16Q34 2 22 12V28Q14 32 6 33Q28 -10 6 -51Z\" fill=\"#867c67\"></path><path d=\"M-27 -12Q-24 -26 -12 -24T-3 -8Q-7 4 -17 3T-27 -12ZM27 -12Q24 -26 12 -24T3 -8Q7 4 17 3T27 -12Z\" fill=\"#0b090c\"></path><g data-pupils=\"1\"><circle cx=\"-15\" cy=\"-10\" r=\"3.500\" fill=\"#c9392f\"></circle><circle cx=\"15\" cy=\"-10\" r=\"3.500\" fill=\"#c9392f\"></circle></g><path d=\"M-4 10L0 1L4 10Z\" fill=\"#171215\"></path><path d=\"M-15 17H15M-11 15v9M-5 15v10M1 15v10M7 15v9\" stroke=\"#2a2420\" stroke-width=\"2.500\"></path></g><g data-knuckle=\"1\"><g transform=\"translate(284 800) scale(.62)\"><g transform=\"scale(1 1)\"><path d=\"M0 26Q-10 10 -13 -10M3 22Q-2 4 -3 -18M7 22Q8 4 8 -18M11 26Q18 12 20 -6M0 30Q-12 26 -20 16\" fill=\"none\" stroke=\"#b3ab9c\" stroke-width=\"5.500\" stroke-linecap=\"round\"></path><path d=\"M-2 24Q6 16 13 24L11 60H0Z\" fill=\"#b3ab9c\"></path><path d=\"M-13 -10l-2 -11l5 9ZM-3 -18l0 -12l4 11ZM8 -18l2 -12l2 12ZM20 -6l5 -10l-1 12ZM-20 16l-8 -6l5 8Z\" fill=\"#2a2428\"></path></g></g></g><g transform=\"translate(362 804) scale(.62)\"><g transform=\"scale(-1 1)\"><path d=\"M0 26Q-10 10 -13 -10M3 22Q-2 4 -3 -18M7 22Q8 4 8 -18M11 26Q18 12 20 -6M0 30Q-12 26 -20 16\" fill=\"none\" stroke=\"#b3ab9c\" stroke-width=\"5.500\" stroke-linecap=\"round\"></path><path d=\"M-2 24Q6 16 13 24L11 60H0Z\" fill=\"#b3ab9c\"></path><path d=\"M-13 -10l-2 -11l5 9ZM-3 -18l0 -12l4 11ZM8 -18l2 -12l2 12ZM20 -6l5 -10l-1 12ZM-20 16l-8 -6l5 8Z\" fill=\"#2a2428\"></path></g></g>"
      },
      {
        "name": "hand",
        "rise": 130,
        "svg": "<g data-knuckle=\"1\"><g transform=\"translate(316 776) scale(.95)\"><g transform=\"scale(1 1)\"><path d=\"M0 26Q-10 10 -13 -10M3 22Q-2 4 -3 -18M7 22Q8 4 8 -18M11 26Q18 12 20 -6M0 30Q-12 26 -20 16\" fill=\"none\" stroke=\"#b3ab9c\" stroke-width=\"5.500\" stroke-linecap=\"round\"></path><path d=\"M-2 24Q6 16 13 24L11 60H0Z\" fill=\"#b3ab9c\"></path><path d=\"M-13 -10l-2 -11l5 9ZM-3 -18l0 -12l4 11ZM8 -18l2 -12l2 12ZM20 -6l5 -10l-1 12ZM-20 16l-8 -6l5 8Z\" fill=\"#2a2428\"></path></g><path d=\"M-2 56H13V130H-2Z\" fill=\"#8f887a\"></path></g></g>"
      },
      {
        "name": "eyes",
        "rise": 0,
        "svg": "<g data-pupils=\"1\"><path d=\"M290 768Q299 758 308 769Q299 775 290 768ZM350 768Q341 758 332 769Q341 775 350 768Z\" fill=\"#d9a441\"></path><path d=\"M299 761V774M341 761V774\" stroke=\"#0b0a0e\" stroke-width=\"3\"></path></g>"
      }
    ]
  }
};

/** The window's leading, drawn over whoever looks out of the Library's window. */
export const BARS = "<g fill=\"none\" stroke=\"#3a343a\" stroke-width=\"9\"><path d=\"M690 104V442M590 322H792\"></path><path d=\"M588 236Q596 186 640 160Q684 186 690 236Q696 186 740 160Q784 186 792 236\"></path><circle cx=\"690\" cy=\"156\" r=\"19\"></circle></g><g fill=\"none\" stroke=\"#5a5258\" stroke-width=\"2\"><path d=\"M590 440V217Q596 151 690 110Q784 151 790 217V440\"></path></g>\n";

export const BAT = "<g data-wing=\"1\"><path d=\"M38 18Q30 4 14 4L2 14Q10 13 13 22Q20 17 24 26Q30 20 38 28Z\" fill=\"#07060a\" stroke=\"#6b6270\" stroke-width=\"1\"></path></g><g data-wing=\"1\"><path d=\"M42 18Q50 4 66 4L78 14Q70 13 67 22Q60 17 56 26Q50 20 42 28Z\" fill=\"#07060a\" stroke=\"#6b6270\" stroke-width=\"1\"></path></g><path d=\"M34 14L35 6L38 11H42L45 6L46 14Q48 28 40 34Q32 28 34 14Z\" fill=\"#0d0b10\" stroke=\"#6b6270\" stroke-width=\"1\"></path><circle cx=\"37.500\" cy=\"15\" r=\"1.500\" fill=\"#c9392f\"></circle><circle cx=\"42.500\" cy=\"15\" r=\"1.500\" fill=\"#c9392f\"></circle>";
