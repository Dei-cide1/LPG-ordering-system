<?php

declare(strict_types=1);

function generate_otp_email_html(string $title, string $message, string $otpCode, string $footerNote): string
{
    return <<<HTML
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>AJ Trading LPG</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8f9fa; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #1a1d20;">
    <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
        <div style="background-color: #ffffff; border: 1px solid #e5e9f2; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
            <div style="background-color: #1f7a45; padding: 24px; text-align: center;">
                <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600; letter-spacing: 0.5px;">AJ Trading LPG</h1>
            </div>
            <div style="padding: 32px 24px;">
                <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #1a1d20;">{$title}</h2>
                <p style="margin: 0 0 24px; font-size: 16px; line-height: 1.5; color: #6c757d;">{$message}</p>
                <div style="background-color: #f8f9fa; border: 1px dashed #ced4da; border-radius: 8px; padding: 24px; text-align: center; margin-bottom: 24px;">
                    <div style="font-size: 36px; font-weight: 700; color: #1f7a45; letter-spacing: 6px;">{$otpCode}</div>
                </div>
                <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #6c757d;">This code expires in 5 minutes.</p>
                <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #6c757d;">{$footerNote}</p>
            </div>
        </div>
        <div style="text-align: center; padding-top: 20px;">
            <p style="margin: 0; font-size: 12px; color: #adb5bd;">&copy; 2026 AJ Trading LPG. All rights reserved.</p>
        </div>
    </div>
</body>
</html>
HTML;
}
