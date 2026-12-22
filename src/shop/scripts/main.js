// Starts the shop. The order matters: fill the pages first, then show the right one.
import { startBasketWindow, renderBasket } from './basket/basket-window.js';
import { startDeliveryForm } from './basket/delivery-form.js';
import { startAccountWindow } from './members/account-window.js';
import { startJoinForm } from './members/join-form.js';
import { renderMember } from './members/session.js';
import { followOtherTabs } from './other-tabs.js';
import { startHero } from './pages/hero.js';
import { startPatterns } from './pages/patterns.js';
import { showPreviewedItem } from './pages/preview.js';
import { startRouter } from './pages/router.js';
import { fillShelves } from './pages/shelves.js';
import { fillShopDetails } from './pages/shop-details.js';
import { startDetail } from './windows/detail.js';
import { startWindows } from './windows/window.js';

fillShelves();
fillShopDetails();

startWindows();
startDetail();
startBasketWindow();
startDeliveryForm();
startAccountWindow();
startJoinForm();
renderMember();
renderBasket();
followOtherTabs();

startHero();
startPatterns();
startRouter();
showPreviewedItem();
