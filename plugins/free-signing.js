/**
 * Installation gratuite avec Xcode (compte Apple sans abonnement) :
 * les comptes gratuits n'ont pas le droit aux notifications push, donc on retire
 * cette autorisation quand FREE_SIGNING=1. Sans cette variable, rien ne change.
 */
const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = function withFreeSigning(config) {
  if (process.env.FREE_SIGNING !== '1') return config;
  return withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    return c;
  });
};
