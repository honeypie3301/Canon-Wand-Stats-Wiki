-- Version: 1.0.5
-- Canon Wand Stats (UE4SS Lua Mod)
-- Uses supported wood, core, length, flexibility, and pairing bonuses to set
-- player damage against NPCs.

local MOD_NAME = "[CanonWandStats]"

-- Set to true to apply the True Elder Wand damage override (+50%).
-- when Elder wood + Dragon Heartstring core is equipped.
local USE_TRUE_ELDER_STATS_FOR_ELDER_DRAGON = true

-- Set to false and restart to restore the normal wand bonuses.
local EXTREME_TEST_MODE = false
local EXTREME_DAMAGE_MULTIPLIER = 100

local function Log(msg)
    print(string.format("%s %s\n", MOD_NAME, tostring(msg)))
end

-- ============================================================================
-- 1. STAT TABLES (EASILY CONFIGURABLE)
--    Values are percentage bonuses: 0.15 = +15%, -0.10 = -10% (faster cooldown)
-- ============================================================================

local CORES = {
    dragon  = { spellDmg = 0.15, ancientDmg = 0.10, cooldown =  0.10, ancientGain = 0.00, defense = 0.00, protego = 0.00 }, -- Highest raw power, slightly slower cooldowns
    phoenix = { spellDmg = 0.10, ancientDmg = 0.00, cooldown =  0.00, ancientGain = 0.20, defense = 0.00, protego = 0.10 }, -- Best Ancient Magic gain & versatility
    unicorn = { spellDmg = 0.08, ancientDmg = 0.00, cooldown = -0.15, ancientGain = 0.00, defense = 0.15, protego = 0.00 }, -- Fastest cooldowns & highest defense
}

local WOODS = {
    -- Balance values for the current general damage path. Specialty bonuses
    -- are retained for future effect-specific integrations.
    acacia       = { spellDmg = 0.04 },
    alder        = { spellDmg = 0.04 },
    apple        = { spellDmg = 0.04 },
    ash          = { spellDmg = 0.05, stupefy = 0.10 },
    aspen        = { spellDmg = 0.09 },
    beech        = { spellDmg = 0.04 },
    blackthorn   = { spellDmg = 0.10, protegoCounter = 0.10 },
    blackwalnut  = { spellDmg = 0.07 },
    cedar        = { spellDmg = 0.05 },
    cherry       = { spellDmg = 0.08 },
    chestnut     = { spellDmg = 0.05 },
    cypress      = { spellDmg = 0.05, vsDark = 0.10 },
    dogwood      = { spellDmg = 0.04 },
    ebony        = { spellDmg = 0.10, redSpell = 0.10 },
    elder        = { spellDmg = 0.12, defense = -0.10 },
    elm          = { spellDmg = 0.06 },
    englishoak   = { spellDmg = 0.05, maxHealth = 0.12, basicCast = 0.08 },
    fir          = { spellDmg = 0.05 },
    hawthorn     = { spellDmg = 0.05, healing = 0.10, curseResist = 0.10 },
    hazel        = { spellDmg = 0.05, ancientThrow = 0.12 },
    holly        = { spellDmg = 0.05, protego = 0.15, stupefy = 0.10 },
    hornbeam     = { spellDmg = 0.06 },
    larch        = { spellDmg = 0.06 },
    laurel       = { spellDmg = 0.08 },
    maple        = { spellDmg = 0.06 },
    pear         = { spellDmg = 0.04 },
    pine         = { spellDmg = 0.06 },
    poplar       = { spellDmg = 0.06 },
    redoak       = { spellDmg = 0.09 },
    redwood      = { spellDmg = 0.08, dodgeCounter = 0.12 },
    rowan        = { spellDmg = 0.05 },
    silverlime   = { spellDmg = 0.04 },
    spruce       = { spellDmg = 0.06 },
    sycamore     = { spellDmg = 0.06 },
    vine         = { spellDmg = 0.05, controlForce = 0.15 },
    walnut       = { spellDmg = 0.08 },
    willow       = { spellDmg = 0.04, healing = 0.20, charmCooldown = -0.10 },
    yew          = { spellDmg = 0.11, darkArts = 0.12 },
}


local COMBOS = {
    ["holly+phoenix"]    = { stupefy = 0.15, ancientGain = 0.15,  label = "Harry Potter (Holly + Phoenix Feather)" },
    ["yew+phoenix"]      = { darkArts = 0.15, spellDmg = 0.10,    label = "Lord Voldemort (Yew + Phoenix Feather)" },
    ["vine+dragon"]      = { charmCooldown = -0.15, comboDmg = 0.10, label = "Hermione Granger (Vine + Dragon Heartstring)" },
    ["willow+unicorn"]   = { healing = 0.25, lowHpDefense = 0.15, label = "Ron Weasley (Willow + Unicorn Hair)" },
    ["hawthorn+unicorn"] = { vsCursed = 0.12,                     label = "Draco Malfoy (Hawthorn + Unicorn Hair)" },
    ["cypress+unicorn"]  = { vsDark = 0.15,                       label = "Remus Lupin (Cypress + Unicorn Hair)" },
    -- NOTE: Not 100% canon-accurate because vanilla Hogwarts Legacy does not have
    -- the Elder Wand's canon core (Thestral Tail Hair).
    ["elder+dragon"]     = { spellDmg = 0.18, ancientDmg = 0.15,  label = "Elder + Dragon Heartstring (Closest Vanilla Build)" },
}

-- NOTE: The True Elder Wand's canon core is Thestral Tail Hair, which is not
-- available in vanilla Ollivanders. This override applies if the actual
-- Elder Wand object (e.g., Niamh's Trial or a cosmetic mod) is detected.
local TRUE_ELDER_WAND = {
    spellDmg    =  0.50, -- +50% All Spell Damage
    ancientDmg  =  0.40, -- +40% Ancient Magic Damage
    ancientGain =  0.40, -- +40% Ancient Magic Meter Gain
    cooldown    = -0.25, -- -25% Spell Cooldowns
    protego     =  0.25, -- +25% Protego / Counter-Spell Strength
    label       = "True Elder Wand (Deathly Hallow)"
}

-- ============================================================================
-- 2. SAFE STAT COMPUTATION
-- ============================================================================

local function NormalizeKey(str)
    if not str then return "" end
    return string.lower(tostring(str))
end

local function MatchTableKey(rawStr, tbl)
    local norm = NormalizeKey(rawStr)
    local bestMatch
    for k in pairs(tbl) do
        if string.find(norm, k, 1, true) and (not bestMatch or #k > #bestMatch) then
            bestMatch = k
        end
    end
    return bestMatch
end

local function GetWoodKey(rawWood)
    local key = NormalizeKey(rawWood):gsub("[^a-z]", ""):gsub("^wood", "")
    if key == "oak" then key = "englishoak" end
    if WOODS[key] then return key end
end

local ActiveWandStats = {
    spellDmgMult = 1.0,
    cooldownMult = 1.0,
    ancientDmgMult = 1.0,
    defenseMult = 1.0,
    protegoMult = 1.0,
    summary = "Default (No wand detected yet)"
}

local function ComputeWandStats(woodStr, coreStr, lengthInches, flexStr, isTrueElder)
    local stats = {
        spellDmgMult = 1.0,
        cooldownMult = 1.0,
        ancientDmgMult = 1.0,
        defenseMult = 1.0,
        protegoMult = 1.0,
        summary = ""
    }

    local coreKey = MatchTableKey(coreStr, CORES)
    local woodKey = GetWoodKey(woodStr)

    if isTrueElder or (USE_TRUE_ELDER_STATS_FOR_ELDER_DRAGON and woodKey == "elder" and coreKey == "dragon") then
        stats.spellDmgMult = 1.0 + TRUE_ELDER_WAND.spellDmg
        stats.ancientDmgMult = 1.0 + TRUE_ELDER_WAND.ancientDmg
        stats.cooldownMult = 1.0 + TRUE_ELDER_WAND.cooldown
        stats.protegoMult = 1.0 + TRUE_ELDER_WAND.protego
        stats.summary = TRUE_ELDER_WAND.label
        return stats
    end

    if coreKey and CORES[coreKey] then
        local c = CORES[coreKey]
        stats.spellDmgMult = stats.spellDmgMult + (c.spellDmg or 0)
        stats.ancientDmgMult = stats.ancientDmgMult + (c.ancientDmg or 0)
        stats.cooldownMult = stats.cooldownMult + (c.cooldown or 0)
        stats.defenseMult = stats.defenseMult + (c.defense or 0)
        stats.protegoMult = stats.protegoMult + (c.protego or 0)
    end

    if woodKey and WOODS[woodKey] then
        local w = WOODS[woodKey]
        stats.spellDmgMult = stats.spellDmgMult + (w.spellDmg or 0)
        stats.defenseMult = stats.defenseMult + (w.defense or 0)
        stats.protegoMult = stats.protegoMult + (w.protego or 0)
    end

    if woodKey and coreKey then
        local comboKey = woodKey .. "+" .. coreKey
        local combo = COMBOS[comboKey]
        if combo then
            stats.spellDmgMult = stats.spellDmgMult + (combo.spellDmg or 0)
            stats.ancientDmgMult = stats.ancientDmgMult + (combo.ancientDmg or 0)
            stats.summary = string.format("%s | Combo: %s", woodKey .. "+" .. coreKey, combo.label)
        else
            stats.summary = string.format("%s + %s", woodKey, coreKey)
        end
    else
        stats.summary = string.format("Wood=%s, Core=%s", tostring(woodStr), tostring(coreStr))
    end

    -- Length tuning (9.5 - 14.5 inches)
    if type(lengthInches) == "number" then
        if lengthInches <= 11.0 then
            stats.cooldownMult = stats.cooldownMult - 0.06
        elseif lengthInches >= 13.0 then
            stats.spellDmgMult = stats.spellDmgMult + 0.06
        else
            stats.spellDmgMult = stats.spellDmgMult + 0.03
            stats.cooldownMult = stats.cooldownMult - 0.03
        end
    end

    -- Flexibility tuning
    local flexNorm = NormalizeKey(flexStr)
    if string.find(flexNorm, "unyielding") or string.find(flexNorm, "rigid") or string.find(flexNorm, "solid") then
        stats.spellDmgMult = stats.spellDmgMult + 0.05
    elseif string.find(flexNorm, "supple") or string.find(flexNorm, "swishy") or string.find(flexNorm, "whippy") then
        stats.cooldownMult = stats.cooldownMult - 0.05
    end

    local wood = WOODS[woodKey] or {}
    local combo = woodKey and coreKey and COMBOS[woodKey .. "+" .. coreKey] or {}
    stats.stupefy = (wood.stupefy or 0) + (combo.stupefy or 0)
    stats.darkArts = (wood.darkArts or 0) + (combo.darkArts or 0)
    return stats
end

-- ============================================================================
-- 3. PHOENIX RUNTIME HOOKS
-- ============================================================================
local UEHelpers = require("UEHelpers")

local function Valid(object)
    return object and object:IsValid()
end

local function SameObject(left, right)
    return Valid(left) and Valid(right) and left:GetAddress() == right:GetAddress()
end

local function AsString(value)
    if type(value) == "string" then return value end
    if value then return value:ToString() end
    return ""
end

local LENGTH_WORDS = {
    Nine = 9, Ten = 10, Eleven = 11, Twelve = 12, Thirteen = 13, Fourteen = 14
}
local LENGTH_FRACTIONS = {
    [""] = 0, AndAQuarter = 0.25, AndAHalf = 0.5, AndThreeQuarters = 0.75
}

local function ReadLength(raw)
    local length = tonumber(raw:match("%d+%.?%d*"))
    if not length then
        local whole, suffix = raw:match("^([A-Z][a-z]+)(.*)$")
        local inches = LENGTH_WORDS[whole]
        local fraction = LENGTH_FRACTIONS[suffix]
        if inches and fraction then length = inches + fraction end
    end
    if length and length >= 9.5 and length <= 14.5 then return length end
end

local function ReadWand()
    local defaultManager = StaticFindObject("/Script/Phoenix.Default__UIManager")
    if not Valid(defaultManager) then return end
    local manager = defaultManager:GetUIManagerPure()
    if not Valid(manager) then return end

    local info = {}
    if not manager:GetPlayerChosenWandInfo(info, info, info, info, info) then return end

    local wood = AsString(info.WandWood)
    local core = AsString(info.WandCore)
    if not MatchTableKey(core, CORES) then
        return nil, string.format("No recognized core (wood=%q, core=%q)", wood, core)
    end

    local rawLength = AsString(info.WandLength):gsub(",", ".")
    local length = ReadLength(rawLength)
    local flex = AsString(info.WandFlex)
    return ComputeWandStats(wood, core, length, flex, false),
        string.format("wood=%q core=%q length=%q flex=%q", wood, core, rawLength, flex)
end

local EVENT_DELAY_MS = 750
local SLOW_RETRY_DELAY_MS = 3000
local FAST_RETRY_COUNT = 12
local session
local applied = {}
local lastMessage
local lastError

local function Status(message)
    if message ~= lastMessage then Log(message) end
    lastMessage = message
end

local function IsActivePlayer(controller, pawn, world)
    return Valid(controller) and Valid(pawn) and Valid(world)
        and SameObject(controller.Pawn, pawn)
        and SameObject(controller:GetWorld(), world)
        and SameObject(pawn:GetWorld(), world)
        and pawn:IsActorBeingDestroyed() ~= true
        and controller:IsMoveInputIgnored() == false
        and controller:IsLookInputIgnored() == false
end

local cooldownPawnKey
local cooldownBaseRate
local cooldownWrittenRate

local function ApplyCooldown(pawn, durationMultiplier)
    local key = tostring(pawn:GetAddress()) .. ":" .. pawn:GetFullName()
    if key ~= cooldownPawnKey then
        cooldownPawnKey = key
        cooldownBaseRate, cooldownWrittenRate = nil, nil
    end
    if durationMultiplier == 1 and not cooldownWrittenRate then return end

    local currentRate = pawn:GetCooldownRateScale()
    if type(currentRate) ~= "number" or currentRate ~= currentRate or currentRate <= 0
        or currentRate == math.huge or durationMultiplier <= 0 then return end

    -- Preserve an external rate change, and avoid multiplying our own last write.
    if not cooldownWrittenRate or math.abs(currentRate - cooldownWrittenRate) > 0.0001 then
        cooldownBaseRate = currentRate
        cooldownWrittenRate = nil
    end
    local desiredRate = cooldownBaseRate / durationMultiplier
    if math.abs(currentRate - desiredRate) <= 0.0001 then return end

    pawn:SetCooldownRateScale(desiredRate)
    local appliedRate = pawn:GetCooldownRateScale()
    if type(appliedRate) == "number" and math.abs(appliedRate - desiredRate) <= 0.001 then
        cooldownWrittenRate = durationMultiplier ~= 1 and appliedRate or nil
        Log(string.format("Spell cooldown duration %.0f%% | rate %.3f -> %.3f",
            durationMultiplier * 100, currentRate, appliedRate))
    else
        Log("Cooldown setter did not retain the requested rate.")
    end
end

local function ApplyToLiveNPC(npc, world, multiplier, current)
    if not Valid(npc) or not SameObject(npc:GetWorld(), world) then return false end
    local name = npc:GetFullName()
    if name:find("Default__", 1, true) then return false end
    if npc:IsActorBeingDestroyed() == true or not Valid(npc) then return false end

    local address = npc:GetAddress()
    local previous = applied[address]
    if previous and previous.name == name and previous.multiplier == multiplier then
        current[address] = previous
        return false
    end
    npc:SetDamageFromPlayerMult(multiplier)
    current[address] = {name = name, multiplier = multiplier}
    return true
end

local function RefreshDamage()
    local controller = UEHelpers.GetPlayerController()
    local pawn = Valid(controller) and controller.Pawn
    local world = Valid(pawn) and pawn:GetWorld()
    if not IsActivePlayer(controller, pawn, world) then
        session = nil
        return false
    end

    local identity = tostring(world:GetAddress()) .. ":" .. tostring(pawn:GetAddress()) .. ":" .. pawn:GetFullName()
    if identity ~= session then
        session = identity
        return false
    end

    local multiplier, description
    local cooldownMultiplier = 1
    if EXTREME_TEST_MODE then
        multiplier, description = EXTREME_DAMAGE_MULTIPLIER, "Extreme test mode"
    else
        local stats, details = ReadWand()
        if not stats then
            Status(details or "Waiting for saved wand selection.")
            return false
        end
        multiplier, description = stats.spellDmgMult, stats.summary
        cooldownMultiplier = stats.cooldownMult
    end

    if not IsActivePlayer(controller, pawn, world) then
        session = nil
        return false
    end
    local cooldownOk, cooldownError = pcall(ApplyCooldown, pawn, cooldownMultiplier)
    if not cooldownOk then Log("Cooldown refresh failed: " .. tostring(cooldownError)) end

    local current = {}
    local updated = 0
    local firstError
    for _, npc in ipairs(FindAllOf("NPC_Character") or {}) do
        if not IsActivePlayer(controller, pawn, world) then
            session = nil
            return false
        end
        local ok, changed = pcall(ApplyToLiveNPC, npc, world, multiplier, current)
        if ok and changed then
            updated = updated + 1
        elseif not ok and not firstError then
            firstError = tostring(changed)
        end
    end
    applied = current
    Status(string.format("%s | Wand damage %.2fx", description, multiplier))
    if updated > 0 then Log(string.format("Applied %.2fx player damage to %d loaded NPCs.", multiplier, updated)) end
    if firstError and firstError ~= lastError then Log("Skipped an NPC: " .. firstError) end
    lastError = firstError
    return true
end

local queued = false
local fastRetriesRemaining = 0
local lastScheduleError

local function ScheduleFailed(err)
    queued = false
    local message = tostring(err)
    if message ~= lastScheduleError then Log("Could not queue damage refresh: " .. message) end
    lastScheduleError = message
end

local QueueRefresh
local function RunRefresh()
    queued = false
    lastScheduleError = nil

    local ok, complete = pcall(RefreshDamage)
    if not ok then
        session = nil
        if complete ~= lastError then Log("Damage refresh failed: " .. tostring(complete)) end
        lastError = complete
        return
    end
    if complete then return end

    -- Retain a pending refresh during long cutscenes. Readiness is checked
    -- before enumerating NPCs, and successful refreshes leave no timer running.
    local delay = SLOW_RETRY_DELAY_MS
    if fastRetriesRemaining > 0 then
        fastRetriesRemaining = fastRetriesRemaining - 1
        delay = EVENT_DELAY_MS
    end
    QueueRefresh(delay)
end

local function DispatchLegacyRefresh()
    local ok, err = pcall(ExecuteInGameThread, RunRefresh)
    if not ok then ScheduleFailed(err) end
end

QueueRefresh = function(delay)
    if queued then return end
    queued = true
    local ok, err
    if type(ExecuteInGameThreadWithDelay) == "function" then
        ok, err = pcall(ExecuteInGameThreadWithDelay, delay, RunRefresh)
    else
        ok, err = pcall(ExecuteWithDelay, delay, DispatchLegacyRefresh)
    end
    if not ok then ScheduleFailed(err) end
end

local function RequestRefresh()
    fastRetriesRemaining = FAST_RETRY_COUNT
    QueueRefresh(EVENT_DELAY_MS)
end

local function AddPostHook(path, callback)
    local ok, err = pcall(RegisterHook, path, function() end, callback)
    if not ok then Log("Could not register " .. path .. ": " .. tostring(err)) end
end

-- Callbacks request work only. They never carry an NPC object into a later callback.
local ok, err = pcall(NotifyOnNewObject, "/Script/Phoenix.NPC_Character", RequestRefresh)
if not ok then Log("Could not register NPC spawn notification: " .. tostring(err)) end
AddPostHook("/Script/Engine.PlayerController:ClientRestart", function()
    session = nil
    RequestRefresh()
end)
AddPostHook("/Script/Phoenix.UIManager:SetPlayerChosenWandInfo", RequestRefresh)

Log("Automatic wand damage refresh is event-driven.")
RequestRefresh()
