<?php
require_once __DIR__ . '/../backend/models/Delivery.php';
$d = new Delivery();
var_dump($d->getAll());
