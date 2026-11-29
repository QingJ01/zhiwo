import { createElement } from "react";

const icons = {
  "plus": [
    [
      "path",
      {
        "d": "M12 5v14M5 12h14"
      }
    ]
  ],
  "search": [
    [
      "circle",
      {
        "cx": "10.5",
        "cy": "10.5",
        "r": "6.5"
      }
    ],
    [
      "path",
      {
        "d": "m16 16 4 4"
      }
    ]
  ],
  "chat": [
    [
      "path",
      {
        "d": "M20 11.5a8 8 0 0 1-8 8H5l2-3a8 8 0 1 1 13-5z"
      }
    ]
  ],
  "inbox": [
    [
      "path",
      {
        "d": "M4 4h16l2 10v6H2v-6zM2 14h6l2 3h4l2-3h6"
      }
    ]
  ],
  "book": [
    [
      "path",
      {
        "d": "M4 3h13a3 3 0 0 1 3 3v15H7a3 3 0 0 1-3-3zm0 15a3 3 0 0 1 3-3h13M8 7h8"
      }
    ]
  ],
  "plug": [
    [
      "path",
      {
        "d": "M8 3v5m8-5v5M6 8h12v3a6 6 0 0 1-6 6v4M9 8h6"
      }
    ]
  ],
  "settings": [
    [
      "circle",
      {
        "cx": "12",
        "cy": "12",
        "r": "3"
      }
    ],
    [
      "path",
      {
        "d": "m10 2-1 3-3 1-3-1-1 3 2 2v4l-2 2 1 3 3-1 3 1 1 3h4l1-3 3-1 3 1 1-3-2-2v-4l2-2-1-3-3 1-3-1-1-3z"
      }
    ]
  ],
  "panel": [
    [
      "rect",
      {
        "x": "3",
        "y": "4",
        "width": "18",
        "height": "16",
        "rx": "2"
      }
    ],
    [
      "path",
      {
        "d": "M15 4v16"
      }
    ]
  ],
  "arrow": [
    [
      "path",
      {
        "d": "M12 19V5m-6 6 6-6 6 6"
      }
    ]
  ],
  "chev": [
    [
      "path",
      {
        "d": "m9 18 6-6-6-6"
      }
    ]
  ],
  "down": [
    [
      "path",
      {
        "d": "m6 9 6 6 6-6"
      }
    ]
  ],
  "clock": [
    [
      "circle",
      {
        "cx": "12",
        "cy": "12",
        "r": "9"
      }
    ],
    [
      "path",
      {
        "d": "M12 7v5l3 2"
      }
    ]
  ],
  "check": [
    [
      "path",
      {
        "d": "m5 12 4 4L19 6"
      }
    ]
  ],
  "eye": [
    [
      "path",
      {
        "d": "M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12z"
      }
    ],
    [
      "circle",
      {
        "cx": "12",
        "cy": "12",
        "r": "3"
      }
    ]
  ],
  "shield": [
    [
      "path",
      {
        "d": "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z"
      }
    ]
  ],
  "file": [
    [
      "path",
      {
        "d": "M5 3h9l5 5v13H5zm9 0v6h5M8 13h8m-8 4h8"
      }
    ]
  ],
  "upload": [
    [
      "path",
      {
        "d": "M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6"
      }
    ]
  ],
  "link": [
    [
      "path",
      {
        "d": "m10 13 4-4m-6 6-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 12a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1",
        "transform": "translate(0 1) scale(.94)"
      }
    ]
  ],
  "globe": [
    [
      "circle",
      {
        "cx": "12",
        "cy": "12",
        "r": "9"
      }
    ],
    [
      "ellipse",
      {
        "cx": "12",
        "cy": "12",
        "rx": "4",
        "ry": "9"
      }
    ],
    [
      "path",
      {
        "d": "M3 12h18"
      }
    ]
  ],
  "terminal": [
    [
      "rect",
      {
        "x": "3",
        "y": "4",
        "width": "18",
        "height": "16",
        "rx": "3"
      }
    ],
    [
      "path",
      {
        "d": "m7 9 3 3-3 3m6 0h4"
      }
    ]
  ],
  "user": [
    [
      "circle",
      {
        "cx": "12",
        "cy": "8",
        "r": "4"
      }
    ],
    [
      "path",
      {
        "d": "M4 21v-2a8 8 0 0 1 16 0v2"
      }
    ]
  ],
  "brain": [
    [
      "path",
      {
        "d": "M12 5c-4-4-9 0-7 4-4 3-2 8 2 9 0 4 5 4 5 0V5zm0 0c4-4 9 0 7 4 4 3 2 8-2 9 0 4-5 4-5 0"
      }
    ]
  ],
  "edit": [
    [
      "path",
      {
        "d": "m4 16 12-12 4 4L8 20H4zm10-10 4 4"
      }
    ]
  ],
  "calendar": [
    [
      "rect",
      {
        "x": "3",
        "y": "5",
        "width": "18",
        "height": "16",
        "rx": "2"
      }
    ],
    [
      "path",
      {
        "d": "M7 2v6m10-6v6M3 10h18"
      }
    ]
  ],
  "layers": [
    [
      "path",
      {
        "d": "m12 3 10 5-10 5L2 8zm-10 9 10 5 10-5m-20 4 10 5 10-5"
      }
    ]
  ],
  "sync": [
    [
      "path",
      {
        "d": "M3 10a9 9 0 0 1 16-4l2 3m0-6v6h-6M21 14A9 9 0 0 1 5 18l-2-3m0 6v-6h6"
      }
    ]
  ],
  "lock": [
    [
      "rect",
      {
        "x": "5",
        "y": "10",
        "width": "14",
        "height": "11",
        "rx": "2"
      }
    ],
    [
      "path",
      {
        "d": "M8 10V6a4 4 0 0 1 8 0v4"
      }
    ]
  ],
  "sun": [
    [
      "circle",
      {
        "cx": "12",
        "cy": "12",
        "r": "4"
      }
    ],
    [
      "path",
      {
        "d": "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"
      }
    ]
  ],
  "moon": [
    [
      "path",
      {
        "d": "M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11z"
      }
    ]
  ],
  "more": [
    [
      "circle",
      {
        "cx": "5",
        "cy": "12",
        "r": "1"
      }
    ],
    [
      "circle",
      {
        "cx": "12",
        "cy": "12",
        "r": "1"
      }
    ],
    [
      "circle",
      {
        "cx": "19",
        "cy": "12",
        "r": "1"
      }
    ]
  ],
  "close": [
    [
      "path",
      {
        "d": "m6 6 12 12M6 18 18 6"
      }
    ]
  ],
  "info": [
    [
      "circle",
      {
        "cx": "12",
        "cy": "12",
        "r": "9"
      }
    ],
    [
      "path",
      {
        "d": "M12 11v6m0-10v.1"
      }
    ]
  ],
  "alert": [
    [
      "path",
      {
        "d": "m12 3 10 18H2zM12 9v5m0 3v.1"
      }
    ]
  ],
  "copy": [
    [
      "rect",
      {
        "x": "8",
        "y": "8",
        "width": "12",
        "height": "12",
        "rx": "2"
      }
    ],
    [
      "path",
      {
        "d": "M16 8V4H4v12h4"
      }
    ]
  ],
  "pin": [
    [
      "path",
      {
        "d": "m15 3 6 6-4 2-3 5-4-4-5 3 7-7zM10 14l-7 7"
      }
    ]
  ]
} as const;

export function Icon({ name, size = 17 }: { name: keyof typeof icons; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name].map(([tag, attrs], i) => createElement(tag, { ...attrs, key: i }))}</svg>;
}
