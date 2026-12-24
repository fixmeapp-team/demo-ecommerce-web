<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * What a list filter's value must look like on the wire. Each type checks the
 * text from the query string and converts it for the database query.
 */
enum FilterValueType: string
{
    case TextValue = 'text';
    case IntegerValue = 'integer';
    case BooleanValue = 'boolean';
    case UuidValue = 'uuid';
    case EnumValue = 'enum';
    case TimestampValue = 'timestamp';

    /**
     * Only ordered types can be filtered with gte and lte.
     */
    public function isOrdered(): bool
    {
        return $this === self::IntegerValue || $this === self::TimestampValue;
    }

    /**
     * The database value for a wire value, or null when the value is invalid.
     *
     * @param  list<string>  $enumValueItems  The allowed values of an EnumValue filter.
     */
    public function convertWireValue(string $wireValue, array $enumValueItems = []): int|bool|string|null
    {
        return match ($this) {
            self::TextValue => $wireValue === '' ? null : $wireValue,
            self::IntegerValue => preg_match('/^-?\d{1,18}$/', $wireValue) === 1 ? (int) $wireValue : null,
            self::BooleanValue => match ($wireValue) {
                'true' => true,
                'false' => false,
                default => null,
            },
            self::UuidValue => preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i', $wireValue) === 1
                ? strtolower($wireValue)
                : null,
            self::EnumValue => in_array($wireValue, $enumValueItems, true) ? $wireValue : null,
            self::TimestampValue => self::convertTimestamp($wireValue),
        };
    }

    /**
     * RFC 3339 ("2026-12-07T08:30:00Z" or with an offset) to the UTC text the
     * database stores ("2026-12-07 08:30:00").
     */
    private static function convertTimestamp(string $wireValue): ?string
    {
        $timestampPattern = '/^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d:([0-5]\d|60)(\.\d+)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/i';

        if (preg_match($timestampPattern, $wireValue, $matchedPartItems) !== 1) {
            return null;
        }

        // PHP would turn February 30 into March 2 without an error.
        if (! checkdate((int) $matchedPartItems[2], (int) $matchedPartItems[3], (int) $matchedPartItems[1])) {
            return null;
        }

        try {
            $parsedTime = new \DateTimeImmutable($wireValue);
        } catch (\Exception) {
            return null;
        }

        $utcTime = $parsedTime->setTimezone(new \DateTimeZone('UTC'));

        // The offset can move the time just out of the years the database can compare.
        return match (true) {
            (int) $utcTime->format('Y') < 1 => '0001-01-01 00:00:00',
            (int) $utcTime->format('Y') > 9999 => '9999-12-31 23:59:59',
            default => $utcTime->format('Y-m-d H:i:s'),
        };
    }
}
