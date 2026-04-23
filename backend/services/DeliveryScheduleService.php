<?php

declare(strict_types=1);

class DeliveryScheduleService
{
    public const SLOTS = [
        'MORNING' => [
            'label' => 'Morning',
            'start' => '08:00:00',
            'end' => '12:00:00',
        ],
        'AFTERNOON' => [
            'label' => 'Afternoon',
            'start' => '12:00:00',
            'end' => '16:00:00',
        ],
        'EVENING' => [
            'label' => 'Evening',
            'start' => '16:00:00',
            'end' => '20:00:00',
        ],
    ];

    public function normalizeCheckoutSchedule(?string $deliveryDate, string $timeSlot): array
    {
        $normalizedSlot = self::normalizeSlot($timeSlot);
        $requestedDate = $this->parseDeliveryDate($deliveryDate);
        $now = new DateTimeImmutable('now');
        $today = $now->setTime(0, 0, 0);

        if ($requestedDate < $today) {
            throw new InvalidArgumentException('Delivery date cannot be in the past.');
        }

        if ($requestedDate->format('Y-m-d') === $today->format('Y-m-d')) {
            $slotEnd = new DateTimeImmutable($today->format('Y-m-d') . ' ' . self::SLOTS[$normalizedSlot]['end']);
            if ($now >= $slotEnd) {
                $requestedDate = $today->modify('+1 day');
            }
        }

        return [
            'delivery_date' => $requestedDate->format('Y-m-d'),
            'time_slot' => $normalizedSlot,
        ];
    }

    public function getSlotState(?string $deliveryDate, ?string $timeSlot): array
    {
        $normalizedSlot = self::normalizeSlot((string) $timeSlot);
        $date = $this->parseDeliveryDate($deliveryDate);
        $slot = self::SLOTS[$normalizedSlot];
        $now = new DateTimeImmutable('now');
        $start = new DateTimeImmutable($date->format('Y-m-d') . ' ' . $slot['start']);
        $end = new DateTimeImmutable($date->format('Y-m-d') . ' ' . $slot['end']);
        $isOverdue = $now > $end;
        $isCurrent = !$isOverdue && $now >= $start && $now <= $end;

        return [
            'delivery_date' => $date->format('Y-m-d'),
            'time_slot' => $normalizedSlot,
            'slot_label' => $slot['label'],
            'slot_start' => $slot['start'],
            'slot_end' => $slot['end'],
            'slot_state' => $isOverdue ? 'OVERDUE' : ($isCurrent ? 'CURRENT' : 'UPCOMING'),
            'is_overdue' => $isOverdue ? 1 : 0,
            'is_current' => $isCurrent ? 1 : 0,
        ];
    }

    public static function normalizeSlot(string $timeSlot): string
    {
        $normalized = strtoupper(trim($timeSlot));
        $aliases = [
            'MORNING' => 'MORNING',
            'AFTERNOON' => 'AFTERNOON',
            'EVENING' => 'EVENING',
            'MORNING SLOT' => 'MORNING',
            'AFTERNOON SLOT' => 'AFTERNOON',
            'EVENING SLOT' => 'EVENING',
        ];

        if (array_key_exists($normalized, $aliases)) {
            return $aliases[$normalized];
        }

        throw new InvalidArgumentException('Invalid time slot.');
    }

    public static function slotSortCaseSql(string $slotColumn): string
    {
        return "CASE {$slotColumn}
            WHEN 'MORNING' THEN 1
            WHEN 'AFTERNOON' THEN 2
            WHEN 'EVENING' THEN 3
            ELSE 4
        END";
    }

    public static function slotStartCaseSql(string $slotColumn): string
    {
        return "CASE {$slotColumn}
            WHEN 'MORNING' THEN '08:00:00'
            WHEN 'AFTERNOON' THEN '12:00:00'
            WHEN 'EVENING' THEN '16:00:00'
            ELSE '23:59:59'
        END";
    }

    public static function slotEndCaseSql(string $slotColumn): string
    {
        return "CASE {$slotColumn}
            WHEN 'MORNING' THEN '12:00:00'
            WHEN 'AFTERNOON' THEN '16:00:00'
            WHEN 'EVENING' THEN '20:00:00'
            ELSE '23:59:59'
        END";
    }

    public static function isOverdueSql(string $dateColumn, string $slotColumn): string
    {
        return 'CASE WHEN NOW() > TIMESTAMP(' . $dateColumn . ', ' . self::slotEndCaseSql($slotColumn) . ') THEN 1 ELSE 0 END';
    }

    public static function isCurrentSql(string $dateColumn, string $slotColumn): string
    {
        return 'CASE WHEN NOW() BETWEEN TIMESTAMP(' . $dateColumn . ', ' . self::slotStartCaseSql($slotColumn) . ') AND TIMESTAMP(' . $dateColumn . ', ' . self::slotEndCaseSql($slotColumn) . ') THEN 1 ELSE 0 END';
    }

    private function parseDeliveryDate(?string $deliveryDate): DateTimeImmutable
    {
        $value = trim((string) $deliveryDate);
        if ($value === '') {
            throw new InvalidArgumentException('Delivery date is required.');
        }

        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        $errors = DateTimeImmutable::getLastErrors();
        if (!$date || ($errors !== false && ($errors['warning_count'] > 0 || $errors['error_count'] > 0))) {
            throw new InvalidArgumentException('Invalid delivery date. Use YYYY-MM-DD.');
        }

        return $date;
    }
}
