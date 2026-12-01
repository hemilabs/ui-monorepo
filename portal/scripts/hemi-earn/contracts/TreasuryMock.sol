// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

/// @title TreasuryMock
/// @notice Minimal Vetro Treasury stand-in for the anvil sandbox. Implements
///         the two views PR #2013's `fetchOraclePrices.ts` reads:
///           - `whitelistedTokens()` → list of L1 tokens covered by the
///             gateway's price oracles.
///           - `tokenConfig(token)` → tuple whose 2nd field is the oracle
///             address for that token. The PR destructures it as
///             `[, oracle] = await getTokenConfig(...)`, so only the oracle
///             field is read downstream — the rest are kept for ABI fidelity
///             with the production Vetro treasury package.
///
///         No auth on the setters — sandbox use only. Setup wires
///         `Gateway.treasury() → TreasuryMock` so the existing
///         `aliasCode(GATEWAY_PROD)` chain bridges cleanly.
contract TreasuryMock {
    struct TokenConfig {
        address vault;
        address oracle;
        uint256 stalePeriod;
        bool depositActive;
        bool withdrawActive;
        uint8 decimals;
    }

    address[] private _whitelistedTokens;
    mapping(address => TokenConfig) private _configs;
    mapping(address => bool) private _isWhitelisted;

    function whitelistedTokens() external view returns (address[] memory) {
        return _whitelistedTokens;
    }

    function tokenConfig(address token_)
        external
        view
        returns (
            address vault,
            address oracle,
            uint256 stalePeriod,
            bool depositActive,
            bool withdrawActive,
            uint8 decimals
        )
    {
        TokenConfig memory c = _configs[token_];
        return (c.vault, c.oracle, c.stalePeriod, c.depositActive, c.withdrawActive, c.decimals);
    }

    /// @notice Idempotent — re-setting the same token overwrites the config
    ///         and skips re-pushing to the whitelist array.
    function setTokenConfig(
        address token_,
        address vault_,
        address oracle_,
        uint256 stalePeriod_,
        bool depositActive_,
        bool withdrawActive_,
        uint8 decimals_
    ) external {
        _configs[token_] = TokenConfig({
            vault: vault_,
            oracle: oracle_,
            stalePeriod: stalePeriod_,
            depositActive: depositActive_,
            withdrawActive: withdrawActive_,
            decimals: decimals_
        });
        if (!_isWhitelisted[token_]) {
            _isWhitelisted[token_] = true;
            _whitelistedTokens.push(token_);
        }
    }
}
