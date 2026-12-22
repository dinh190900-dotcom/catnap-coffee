// Keeps two open tabs the same: one basket and one member.
import { BASKET_KEY, reloadBasket } from './basket/basket.js';
import { refreshFromOtherTab } from './basket/basket-window.js';
import { closeAccount } from './members/account-window.js';
import { MEMBERS_KEY, reloadMembers, signedInEmail } from './members/members.js';
import { forgetTypedDetails, renderMember } from './members/session.js';

export function followOtherTabs() {
  window.addEventListener('storage', ({ key }) => {
    const clearedAll = key === null;
    if (!clearedAll && key !== BASKET_KEY && key !== MEMBERS_KEY) return;
    const previous = signedInEmail();
    reloadMembers();
    const changedPerson = signedInEmail() !== previous;
    if (previous && changedPerson) forgetTypedDetails();
    reloadBasket({ fromOtherTab: true });
    renderMember();
    refreshFromOtherTab();
    if (changedPerson) closeAccount();
  });
}
