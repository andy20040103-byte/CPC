window.CPC_PRESET_NOTES = [
  {
    id: "preset_vol6_warburg_cori",
    volId: "vol6",
    volLabel: "Vol.6",
    anchorKey: "vol6:exam:9",
    anchorLabel: "Vol.6 · 會考重點 #10（Type B 乳酸中毒）",
    selectedText: "Warburg effect",
    contextText: "Type A vs. Type B Lactic Acidosis 完整鑑別與 Warburg + Cori Cycle 雙重機轉",
    createdAt: 1766455733000,
    updatedAt: 1766455733000,
    messages: [
      {
        role: "user",
        text: "Warburg effect（有氧下仍經 LDH 狂產乳酸）＋ 肝衰 Cori 循環清除受阻；唯有化療縮小腫瘤才會降，這邊講清楚一點。",
        ts: 1766455733000
      },
      {
        role: "assistant",
        text: [
          "這段在講的是 **Type B 乳酸中毒（Type B Lactic Acidosis）** 為什麼會「沒休克、血壓正常，乳酸卻一路飆破 20 mmol/L，而且只有打化療才救得回來」。可以拆成**「產出端暴增」**與**「清除端塞車」**兩個機制來看：",
          "",
          "**1. 產出端暴增：Warburg effect（瓦氏效應，有氧糖解）**",
          "• **正常細胞**：氧氣充足時，葡萄糖經糖解變成丙酮酸（Pyruvate）後，會進入粒線體走有氧磷酸化，1 分子葡萄糖可產生約 36 個 ATP（Adenosine triphosphate，三磷酸腺苷），幾乎不產乳酸。",
          "• **快速增生的淋巴瘤細胞（如 AITL，Angioimmunoblastic T-cell lymphoma，血管免疫母細胞性 T 細胞淋巴瘤）**：為了快速複製分裂，癌細胞需要大量碳骨架來合成核酸、蛋白質與細胞膜，因此即使**氧氣非常充足**，它仍故意不進粒線體，而是瘋狂執行「糖解作用」，並透過 **LDH（Lactate dehydrogenase，乳酸脫氫酶）** 把大量丙酮酸直接轉成**乳酸（Lactate）**（同時把 NADH 再生回 NAD⁺，讓糖解能無限加速運轉）。這就是 **Warburg effect**。",
          "",
          "**2. 清除端塞車：肝臟 Cori cycle（科里循環）受阻**",
          "• 正常情況下，血液中過多的乳酸會送到**肝臟**（約佔 70% 清除量），經由 **Cori cycle（科里循環）** 的糖質新生（Gluconeogenesis）重新轉回葡萄糖給身體用。",
          "• 但重症淋巴瘤病人常合併**肝臟腫瘤浸潤、敗血症休克或多重器官衰竭**，肝細胞無法把乳酸回收轉回葡萄糖，導致「上面腫瘤一直狂印乳酸，下面肝臟垃圾車又罷工」，血中乳酸就呈現指數型飆升。",
          "",
          "**3. 為什麼輸液、升壓劑、甚至補重碳酸鈉（NaHCO₃）都沒用，唯有化療會降？**",
          "• 如果是 **Type A 乳酸中毒**（缺血／休克），把血壓跟灌流救回來，細胞重新拿到氧氣，乳酸就會立刻下降。",
          "• 但 **Type B 乳酸中毒** 根本不是缺氧，而是**「腫瘤工廠本身在開足馬力製造乳酸」**。只要腫瘤還在，輸液、升壓劑都關不掉這座工廠；硬打 NaHCO₃（Sodium bicarbonate，碳酸氫鈉）甚至可能讓細胞內產生更多二氧化碳而惡化酸中毒。**唯一能關掉乳酸工廠的方法，就是趕快給有效化療（如類固醇／化學治療）把腫瘤細胞殺死縮小**，乳酸才會真正掉下來。"
        ].join("\n"),
        ts: 1766455733000
      }
    ]
  },
  {
    id: "preset_vol6_warburg_why_no_mito",
    volId: "vol6",
    volLabel: "Vol.6",
    anchorKey: "vol6:exam:9",
    anchorLabel: "Vol.6 · 會考重點 #10（Warburg 效應生化學機轉）",
    selectedText: "有氧下仍經 LDH 狂產乳酸",
    contextText: "Type A vs. Type B Lactic Acidosis 完整鑑別與 Warburg + Cori Cycle 雙重機轉",
    createdAt: 1766455865000,
    updatedAt: 1766455865000,
    messages: [
      {
        role: "user",
        text: "即使氧氣非常充足，癌細胞仍故意不進粒線體，為什麼要這樣？是因為進入粒線體會糖水解嗎？",
        ts: 1766455865000
      },
      {
        role: "assistant",
        text: [
          "**不是因為「糖水解」**，而是因為進入粒線體會把葡萄糖的碳骨架**「全部燒光變成二氧化碳（CO₂）排掉」**！",
          "",
          "**1. 癌細胞缺的不是能量（ATP），而是「蓋新細胞的磚塊」**",
          "• **正常細胞（不常分裂）**：主要需要 ATP（Adenosine triphosphate，三磷酸腺苷）維持生理運作，把葡萄糖送進粒線體走 TCA cycle（Tricarboxylic acid cycle，檸檬酸循環）與氧化磷酸化（Oxidative phosphorylation），燒成 CO₂ 換取最多 ATP（約 36 個）最划算。",
          "• **快速分裂的癌細胞（如 AITL 淋巴瘤）**：每分裂一次都要把整套 **DNA、RNA、蛋白質與細胞膜磷脂質**複製一份。如果把葡萄糖送進粒線體燒光變成 CO₂ 呼出去，就沒有碳原子可以用來合成新細胞了！",
          "",
          "**2. 停在細胞質走糖解，才能「分流原料」蓋新細胞**",
          "• **G6P（Glucose-6-phosphate，葡萄糖-6-磷酸）** → 分流進 **PPP（Pentose phosphate pathway，磷酸五碳糖途徑）**，製造合成 DNA/RNA 的**核糖**，以及合成脂肪酸與抗自由基所需的 **NADPH**（Nicotinamide adenine dinucleotide phosphate，還原態磷酸菸鹼醯胺腺嘌呤二核苷酸）。",
          "• **3-PG（3-phosphoglycerate，3-磷酸甘油酸）** → 分流合成**絲胺酸、甘胺酸**等胺基酸來做蛋白質。",
          "• **DHAP（Dihydroxyacetone phosphate，磷酸二羥丙酮）** → 轉成甘油骨架來合成**細胞膜磷脂質**。",
          "",
          "**3. 那為什麼還要用 LDH（Lactate dehydrogenase，乳酸脫氫酶）狂產乳酸？**",
          "• 細胞質的糖解作用要持續運轉，必須有 **NAD⁺** 才能往下走；把 NADH 變回 NAD⁺ 最快的方法，就是直接由 **LDH** 把丙酮酸轉成**乳酸**排到細胞外。",
          "• **一句話總結**：不進粒線體是為了**保留碳骨架當建材**；經 LDH 產乳酸是為了**快速再生 NAD⁺ 讓糖解生產線全速運轉**。"
        ].join("\n"),
        ts: 1766455865000
      }
    ]
  },
  {
    id: "preset_vol6_ods_hypoxia_clinical",
    volId: "vol6",
    volLabel: "Vol.6",
    anchorKey: "vol6:exam:11",
    anchorLabel: "Vol.6 · 會考重點 #12（滲透壓性去髓鞘與缺氧腦損傷）",
    selectedText: "Osmotic demyelination",
    contextText: "滲透壓性去髓鞘（CPM & EPM）的致病原理與四種特殊染色判讀",
    createdAt: 1766456215000,
    updatedAt: 1766456215000,
    messages: [
      {
        role: "user",
        text: "為什麼滲透壓性去髓鞘與缺氧損傷沒有被列入病程介紹？不重要？病患表現如何？",
        ts: 1766456215000
      },
      {
        role: "assistant",
        text: [
          "**並不是不重要，而是它們屬於「死後解剖病理才發現」的病變，並非生前臨床主動診斷出的主病程**（現已補充進 Vol.6 病程時間軸中）：",
          "",
          "**1. 為什麼生前病程較少提到？**",
          "• 本例生前的主戰場是反覆頸部腫大壓迫氣道（插管氣切）、頑固性淋巴瘤化療、致命 CMV（Cytomegalovirus，巨細胞病毒）／細菌性肺炎與出血性休克。",
          "• 病患在 2025/11/07–11/09 曾矯正低血鈉（**Na 122 → 129 mmol/L**，約 34 小時上升 7 mmol/L），雖然速率看似未超過一般上限，但合併營養不良與重症仍誘發了 **ODS（Osmotic demyelination syndrome，滲透壓性去髓鞘症候群）**；而輕度缺氧缺血性損傷（Hypoxic-ischemic injury, mild）則是臨終前反覆休克所致。",
          "• 由於病患長期處於氣切鎮靜、重症昏迷狀態（甚至出現受壓造成的 coma blister 昏迷水泡），神經學症狀被重症與鎮靜藥物掩蓋，生前未做腦部 MRI（Magnetic resonance imaging，磁振造影），直到解剖才被病理切片抓出來。",
          "",
          "**2. 這兩種腦病變在臨床上會有什麼典型表現？**",
          "• **CPM（Central pontine myelinolysis，中央橋腦髓鞘溶解症）**：常在補鈉後 **2–6 天** 出現延遲性惡化（雙相病程）。橋腦基底的皮質延髓束與皮質脊髓束受損 → **構音困難（dysarthria）、吞嚥困難（dysphagia）、四肢癱瘓（quadriparesis）**，最典型且嚴重可演變成 **「閉鎖症候群（Locked-in syndrome）」**（意識清醒但全身無法動彈，僅能眨眼或垂直轉動眼球）。",
          "• **EPM（Extrapontine myelinolysis，橋腦外髓鞘溶解症）**：影響基底核、視丘或小腦白質 → **肌張力不全（dystonia）、巴金森氏症候群、步態不穩（ataxia）、抽搐或意識改變**。",
          "• **缺氧缺血性腦損傷（Hypoxic-ischemic injury）**：意識混亂、嗜睡、昏迷、癲癇，或因海馬迴 CA1／小腦 Purkinje 細胞受損而出現記憶缺損與協調障礙（本例為輕度，屬臨終灌流不足所致）。"
        ].join("\n"),
        ts: 1766456215000
      }
    ]
  }
];
