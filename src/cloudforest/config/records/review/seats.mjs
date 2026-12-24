export default [
  {
    "at": "bottom",
    "hand": [
      {
        "card": "s3-what-q",
        "play": "queen",
        "question": "q-queen"
      },
      {
        "card": "s3-when-8",
        "play": "when8",
        "playable": true,
        "question": "q-when8",
        "state": "thrown-out"
      },
      {
        "card": "s3-which-10",
        "play": "ten",
        "question": "q-two"
      },
      {
        "card": "s3-how-a",
        "play": "ace",
        "playable": true,
        "question": "q-ace"
      },
      {
        "card": "ebs-what-8"
      }
    ],
    "place": {
      "four": 2,
      "two": 1
    },
    "player": "friday-deployer",
    "sample": true,
    "score": {
      "four": {
        "deals": 1,
        "right": 4
      },
      "two": {
        "deals": 0,
        "right": 4
      },
      "talk": {
        "points": 5
      },
      "all": {
        "points": 6
      },
      "collect": {
        "collect": 1
      }
    }
  },
  {
    "at": "left",
    "hand": [
      {
        "card": "ebs-which-j"
      },
      {
        "card": "ebs-what-7"
      },
      {
        "card": "s3-how-9",
        "state": "shed"
      },
      {
        "card": "s3-when-3",
        "state": "drawn"
      }
    ],
    "place": {
      "four": 1
    },
    "player": "legacy-whisperer",
    "sample": true,
    "score": {
      "four": {
        "deals": 2,
        "right": 7
      },
      "talk": {
        "points": 8
      },
      "all": {
        "points": 7
      },
      "collect": {
        "collect": 2
      }
    }
  },
  {
    "at": "top",
    "hand": [
      {
        "card": "s3-what-a"
      },
      {
        "card": "ebs-what-9",
        "state": "shed"
      },
      {
        "card": "s3-when-3",
        "state": "drawn"
      }
    ],
    "place": {
      "four": 3,
      "two": 2,
      "collect": 2
    },
    "player": "tab-hoarder",
    "sample": true,
    "score": {
      "four": {
        "deals": 1,
        "right": 2
      },
      "two": {
        "deals": 0,
        "right": 2
      },
      "talk": {
        "points": 4
      },
      "all": {
        "points": 3
      },
      "collect": {
        "collect": 1
      }
    }
  },
  {
    "at": "right",
    "gave": true,
    "hand": [
      {
        "card": "ebs-how-k"
      },
      {
        "card": "s3-when-5"
      }
    ],
    "place": {
      "four": 4
    },
    "player": "sleepless-on-call",
    "sample": true,
    "score": {
      "four": {
        "deals": 0,
        "right": 3
      },
      "talk": {
        "points": 2
      },
      "all": {
        "points": 1
      },
      "collect": {
        "collect": 0
      }
    }
  }
];
