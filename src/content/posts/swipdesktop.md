---
title: 把 Linux 桌面塞進 Swipterm
description: SwipDesktop 讓 Linux 桌面直接顯示在 Swipterm 的網頁裡。
date: 2026-12-30
tags: [Linux, iOS]
---

[Swipterm](https://github.com/swipt-automation/Swipterm) 可以在 iPhone 上跑 Linux 容器。想用桌面，可以裝 xrdp，再用 Windows App 連 `localhost:3389`。但一切過去，Swipterm 就退到背景，可能被 iOS 終止，桌面也跟著消失。

[SwipDesktop](https://github.com/powenn/SwipDesktop) 把桌面放進 Swipterm 內建的網頁，不用切 App。程式由 Claude 撰寫。

![在 iPhone 的 Swipterm 裡開著 Kali 桌面和檔案管理員，下方有一排按鍵](./swipdesktop/iphone.png)

## 用途

- 跑只有圖形介面的 Linux 工具
- 用桌面版 Firefox，或打開容器裡正在開發的網站
- 在手機和 Linux 之間傳檔案
- 用 `swipdesktop share` 分享給同網路的電腦，以大螢幕和鍵盤操作
- 試用不同的發行版

## 操作

整個畫面是觸控板：滑動移動游標，點一下是左鍵，兩指點是右鍵，兩指滑動是捲動，長按再滑是拖曳。也可以改成直接點。

手機鍵盤沒有的 Esc、Tab、Ctrl 和方向鍵放在下方，可以自己排序，或加入組合鍵和整段指令。

![Kali 終端機，下方是按鍵列](./swipdesktop/terminal.png)
![選單，分成開啟、視窗、畫面、編輯和工具](./swipdesktop/menu.png)
![編輯按鍵列，可以排序、新增組合鍵和文字鍵](./swipdesktop/keys.png)

## 怎麼運作

1. TigerVNC 開一個看不見的螢幕，XFCE 畫在上面
2. Python 伺服器用 websockify 把 VNC 轉成 WebSocket，並提供網頁
3. 網頁用 noVNC 顯示畫面，把觸控轉成滑鼠和鍵盤

## 和 UTM 的差別

兩者底層都是模擬一台機器。[UTM](https://github.com/utmapp/UTM) 是通用虛擬機，能跑 Windows 和 x86，也有圖形輸出。Swipterm 專門跑 ARM64 Linux，不用設定虛擬硬體，還能從 Linux 裡轉發連接埠、在 App 裡開網頁。

## JIT 和 iPad

側載版的 Swipterm 可以開 JIT。[官方在 iPhone 15 Pro 上的測試](https://github.com/swipt-automation/Swipterm#benchmarks)大約快 3 倍：

| 測試 | 沒有 JIT | 有 JIT |
| --- | --- | --- |
| 編譯 Lua | 31.89 秒 | 11.71 秒 |
| 解壓縮並 `git add` Git 原始碼 | 7.58 秒 | 2.23 秒 |
| 編譯 Ninja | 111.06 秒 | 32.99 秒 |

換成 iPad，螢幕更大，也能接鍵盤滑鼠。和其他 App 並排時，Swipterm 應該也不用退到背景。再加上 JIT，有機會當成輕量的 Linux 工作機。

## 安裝

在 Swipterm 裡執行，容器要有 systemd 和 sudo：

```bash
git clone https://github.com/powenn/SwipDesktop
cd SwipDesktop
./install.sh
swipdesktop start
```

在 Kali、Ubuntu 24.04、Fedora 45 和 Arch Linux ARM 上測試過，也能換成各發行版自己的外觀。

![Kali、Ubuntu、Fedora 和 Arch 的桌面、檔案管理員和終端機](./swipdesktop/looks.png)
