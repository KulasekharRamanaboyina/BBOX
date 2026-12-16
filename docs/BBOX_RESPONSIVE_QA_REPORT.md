# 5M BBOX Responsive QA Report

- **Theme**: Cobalt & Slate (`#F8F9FF`, `#EFF4FF`, `#E5EEFF`, `#022448`, `#0B1C30`, `#C4C6CF`).
- **Desktop (`1440px`, `1280px`)**: Three-column layout (`LeftRail`, `MiddleInbox`, `RightDiscussion`) renders cleanly.
- **Mobile (`390px`, `360px`)**: Single-column `mobileTab` navigation (`left` / `middle` / `right`) prevents horizontal squeezing.
- **Automated Playwright Viewport Matrix (`1440`, `1280`, `1024`, `768`, `390`, `360`)**: **BLOCKED** (`@playwright/test` not installed in offline sandbox).
