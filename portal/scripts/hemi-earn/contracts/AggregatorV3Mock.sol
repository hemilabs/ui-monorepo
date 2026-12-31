// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

/// @title AggregatorV3Mock
/// @notice Minimal Chainlink-style price oracle for the anvil sandbox. The
///         portal's `fetchOraclePrices.ts` reads two views per oracle:
///           - `latestRoundData()` → `(roundId, answer, startedAt, updatedAt,
///             answeredInRound)`. Only `answer` is consumed; the other fields
///             return plausible-but-static values (round id = 1, timestamps
///             = `block.timestamp`). This is the call the portal switched
///             to in commit `64cd39f7` ("Read oracle price via
///             latestRoundData()").
///           - `decimals()` → divisor for `answer`.
///
///         The portal converts via `formatUnits(answer, decimals)` then
///         multiplies by the gateway's peg→USD rate (BTC USD comes from
///         the portal price feed). So an oracle reporting `answer = 1e8,
///         decimals = 8` means "1 WBTC = 1 BTC".
///
///         `latestAnswer()` is kept as a convenience accessor for `cast`
///         scripts that still poll the legacy view — the portal no longer
///         reads it.
///
///         Configurable via setters — no auth, sandbox only.
contract AggregatorV3Mock {
    int256 private _answer;
    uint8 private _decimals;

    constructor(int256 answer_, uint8 decimals_) {
        _answer = answer_;
        _decimals = decimals_;
    }

    function latestAnswer() external view returns (int256) {
        return _answer;
    }

    function latestRoundData()
        external
        view
        returns (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        )
    {
        return (1, _answer, block.timestamp, block.timestamp, 1);
    }

    function decimals() external view returns (uint8) {
        return _decimals;
    }

    function setAnswer(int256 answer_) external {
        _answer = answer_;
    }

    function setDecimals(uint8 decimals_) external {
        _decimals = decimals_;
    }
}
